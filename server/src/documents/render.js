/**
 * Turns a template from `templates.js` plus a set of database records into a
 * flat, printable document: a list of blocks with every placeholder already
 * resolved.
 *
 * The same output feeds the on-screen preview and the PDF writer, so what the
 * coordinator reviews is byte-for-byte the text that gets issued.
 */
import {
  DOCUMENT_TEMPLATES,
  MOA,
  MOA_REMAINING_ARTICLES,
  INSTITUTION,
  salutationFor,
} from './templates.js'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "6 December 2026", the form the office uses on all four documents. */
export function formatLongDate(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/**
 * Two things count as "blank" on these forms: nothing at all, and the literal
 * string "null". A missing value becomes a printed rule rather than an empty gap,
 * because a signature page with a gap is ambiguous once printed.
 */
function isMissing(value) {
  return value === undefined || value === null || String(value).trim() === '' || String(value) === 'null'
}

const BLANK = '_______________'

/**
 * Resolves `{a.b}` against the value map.
 *
 * A missing value yields a printed blank instead of the raw placeholder. Leaving
 * "{student.homeAddress}" on an issued letter would look like a bug at exactly the
 * moment the document matters most.
 */
function resolve(text, values) {
  return String(text).replace(/\{([a-zA-Z0-9_.]+)\}/g, (match, path) => {
    const found = path.split('.').reduce(
      (accumulator, key) => (accumulator == null ? undefined : accumulator[key]),
      values,
    )
    return isMissing(found) ? BLANK : String(found)
  })
}

/**
 * Builds the value map for one document.
 *
 * `student`, `company` and `coordinator` are Mongoose documents or plain objects
 * from the API; every field is treated as optional.
 */
export function buildDocumentValues({ student, company, coordinator, overrides = {} }) {
  const studentDoc = student ?? {}
  const companyDoc = company ?? {}
  const coordinatorDoc = coordinator ?? {}

  const yearSection = [studentDoc.yearLevel, studentDoc.section].filter(Boolean).join(' ')

  const values = {
    date: formatLongDate(),
    termYears: 'five (5) years',
    renewalNoticeDays: 'thirty (30) days',
    completionCertificateDays: 'five (5)',
    confidentialityYears: 'five (5) years',
    terminationNoticeDays: "thirty (30) days'",
    disputeResolutionDays: 'thirty (30) days',
    officeName: 'Institute of Psychology',
    institute: 'Institute of Psychology',
    unitName: '',
    officePurpose: 'quality instruction, research, and extension in Psychology',
    programs: 'the Bachelor of Science in Psychology',
    programSpecificActivity: 'Joint practicum placement and internship supervision',
    purpose: 'competent Psychology graduates',
    collaborationType: 'academic',
    goal: 'strengthening instruction, research, and community engagement in the field',
    contactPerson: coordinatorDoc.name ?? BLANK,
    contactPosition: 'Internship/Clinical Coordinator',
    contactEmail: coordinatorDoc.email ?? BLANK,
    dean: { name: '', position: 'Dean' },
    coordinator: { name: coordinatorDoc.name ?? BLANK, email: coordinatorDoc.email ?? '' },
    partner: {
      name: companyDoc.name ?? BLANK,
      address: companyDoc.address ?? BLANK,
      officerName: companyDoc.officerName ?? companyDoc.contactPerson ?? BLANK,
      officerPosition: companyDoc.officerPosition ?? BLANK,
      label: 'partner institution',
      salutation: salutationFor(
        companyDoc.officerName ?? companyDoc.contactPerson,
        companyDoc.officerPosition,
      ),
    },
    student: {
      name: studentDoc.name ?? BLANK,
      studentId: studentDoc.studentId ?? BLANK,
      program: studentDoc.program ?? 'Bachelor of Science in Psychology',
      // The Letter of Intent reads "under the {student.institute} of", so the name
      // has to be reachable from the student namespace as well as the top level.
      institute: studentDoc.institute ?? 'Institute of Psychology',
      yearLevel: studentDoc.yearLevel ?? BLANK,
      section: studentDoc.section ?? '',
      yearSection: yearSection || BLANK,
      programYearSection:
        [studentDoc.program ?? 'BS Psychology', yearSection].filter(Boolean).join(' ') || BLANK,
      email: studentDoc.email ?? BLANK,
      contactNumber: studentDoc.contactNumber ?? BLANK,
      homeAddress: studentDoc.homeAddress ?? BLANK,
      field: studentDoc.field ?? BLANK,
      requiredHours: studentDoc.requiredHours ?? 400,
      startDate: studentDoc.startDate ? formatLongDate(studentDoc.startDate) : BLANK,
      endDate: studentDoc.endDate ? formatLongDate(studentDoc.endDate) : BLANK,
      skills:
        studentDoc.skills ??
        'psychological assessment, research, and human resource practice',
      expectedLearning:
        studentDoc.expectedLearning ??
        'end-to-end recruitment; compensation and benefits; training and development; labor relations; employee engagement; organizational development',
    },
  }

  /**
   * The endorsement letter prints a short explanatory note by career path; the
   * source form gives the Industrial/HR case, which is what this programme uses.
   */
  values.expectedLearningNote =
    'The Psychology Program’s basic career path is Clinical, Industrial, or Educational setting. For an Industrial or HR setting, expected learning may focus on the following HR facets: end-to-end recruitment, compensation and benefits, training and development, labor relations, employee engagement, and organizational development.'

  // Overrides last, so a caller can pin anything it needs to.
  return { ...values, ...overrides }
}

/**
 * Renders a template into blocks:
 *   { kind: 'heading' | 'paragraph' | 'bullet' | 'table' | 'spacer' | 'closing'
 *     | 'signature' | 'title' | 'article', ... }
 *
 * The PDF writer and the preview both consume this list, so no layout decision is
 * duplicated.
 */
export function renderTemplate(kind, options) {
  const template = DOCUMENT_TEMPLATES[kind]
  if (!template) throw Object.assign(new Error(`Unknown document template: ${kind}`), { status: 400 })

  const values = buildDocumentValues(options)
  const blocks = []

  blocks.push({ kind: 'title', text: template.title.toUpperCase() })

  if (kind === 'moa') {
    blocks.push(...renderMoa(values, options))
  } else {
    for (const section of template.sections) {
      blocks.push(...renderSection(section, values))
    }
  }

  if (template.closing) blocks.push({ kind: 'closing', text: template.closing })

  for (const block of template.signatureBlocks ?? []) {
    blocks.push({
      kind: 'signature',
      label: resolve(block.label, values),
      lines: block.signatories.map(signatory => ({
        name: resolve(signatory.name, values),
        position: resolve(signatory.position, values),
        email: resolve(signatory.email ?? '', values),
        rule: signatory.signatureLine === true,
      })),
    })
  }

  for (const field of template.signatureFields ?? []) {
    blocks.push({ kind: 'signatureField', text: resolve(field, values) })
  }

  return blocks
}

function renderSection(section, values) {
  switch (section.type) {
    case 'heading':
      return [{ kind: 'heading', lines: section.lines.map(line => resolve(line, values)) }]
    case 'text':
      return section.lines.map(line => ({ kind: 'paragraph', text: resolve(line, values) }))
    case 'bullets':
      return section.items.map(item => ({ kind: 'bullet', text: resolve(item, values) }))
    case 'table':
      return [{
        kind: 'table',
        caption: section.caption ? resolve(section.caption, values) : '',
        rows: section.rows.map(([label, value]) => [resolve(label, values), resolve(value, values)]),
      }]
    default:
      return []
  }
}

function renderMoa(values, options) {
  const partner = options.company ?? {}
  const blocks = []

  blocks.push({ kind: 'paragraph', text: 'KNOW ALL PERSONS BY THESE PRESENTS:' })
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      'This Memorandum of Agreement (the “Agreement”) is made and entered into this {date} at the City of Dasmariñas, Cavite, by and between:',
      values,
    ),
  })
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      `${INSTITUTION.name}, a locally funded higher educational institution by the City Government of Dasmariñas with principal address at ${INSTITUTION.address}, represented herein by its President/College Administrator, DR. JUANITO O. CABANIAS, LPT, hereinafter referred to as “KLD”;`,
      values,
    ),
  })
  blocks.push({ kind: 'paragraph', text: '– and –' })
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      `{partner.name}, a duly organized and existing entity under the laws of the Republic of the Philippines, with principal address at {partner.address}, represented herein by its {partner.officerPosition}, {partner.officerName}, hereinafter referred to as the “HOST PARTNER”.`,
      values,
    ),
  })
  blocks.push({
    kind: 'paragraph',
    text: 'KLD and the HOST PARTNER are each a “Party” and together the “Parties.”',
  })
  blocks.push({ kind: 'paragraph', text: 'W I T N E S S E T H:' })

  const programLabel = partner.field ? `the ${partner.field} program` : 'the Programs'
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      `WHEREAS, KLD offers, among others, ${programLabel}; and`,
      values,
    ),
  })
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      'WHEREAS, the Parties wish to set out the terms and conditions of the internship placement of KLD students in the HOST PARTNER;',
      values,
    ),
  })
  blocks.push({
    kind: 'paragraph',
    text: 'NOW, THEREFORE, for and in consideration of the foregoing premises and the mutual covenants herein, the Parties agree as follows:',
  })

  for (const article of [...MOA.articles, ...MOA_REMAINING_ARTICLES]) {
    blocks.push({ kind: 'article', text: article.heading })
    for (const clause of article.clauses) {
      blocks.push({ kind: 'paragraph', text: resolve(clause, values) })
    }
  }

  /**
   * Execution, witnesses and the notarial acknowledgment.
   *
   * These are not decoration: an MoA without the acknowledgment page is not a
   * notarised instrument, so a generated copy that stopped at Article XVI would
   * look complete while being unusable.
   */
  blocks.push({ kind: 'spacer' })
  blocks.push({
    kind: 'paragraph',
    text: 'IN WITNESS WHEREOF, the Parties have signed this Agreement on the date and at the place first written above.',
  })
  blocks.push({
    kind: 'signature',
    label: 'KOLEHIYO NG LUNGSOD NG DASMARIÑAS',
    lines: [
      { name: 'DR. JUANITO O. CABANIAS, LPT', position: 'President / College Administrator', email: 'otp@kld.edu.ph', rule: true },
    ],
  })
  blocks.push({
    kind: 'signature',
    label: resolve('{partner.name}', values),
    lines: [
      {
        name: resolve('{partner.officerName}', values),
        position: resolve('{partner.officerPosition}', values),
        email: '',
        rule: true,
      },
    ],
  })
  blocks.push({
    kind: 'signature',
    label: 'Signed in the presence of:',
    lines: [
      { name: 'MA. VICTORIA C. BALBIO, MBA, MAEd, LPT', position: 'OIC, Office of the Vice President for Academics & Programs Implementation', email: '', rule: true },
      { name: '', position: 'Witness', email: '', rule: true },
    ],
  })

  blocks.push({ kind: 'pageBreak' })
  blocks.push({ kind: 'article', text: 'ACKNOWLEDGMENT' })
  blocks.push({
    kind: 'paragraph',
    text: 'REPUBLIC OF THE PHILIPPINES  )',
  })
  blocks.push({ kind: 'paragraph', text: 'CITY OF DASMARIÑAS          ) S.S.' })
  blocks.push({
    kind: 'paragraph',
    text: resolve(
      'BEFORE ME, a Notary Public for and in Dasmariñas, Cavite, this {date}, personally appeared the following persons, who presented competent evidence of identity:',
      values,
    ),
  })
  blocks.push({
    kind: 'table',
    caption: '',
    rows: [
      ['Name', 'Competent Evidence of Identity / Date and Place of Issue'],
      ['DR. JUANITO O. CABANIAS, LPT', '_______________________'],
      [resolve('{partner.officerName}', values), '_______________________'],
    ],
  })
  blocks.push({
    kind: 'paragraph',
    text: 'known to me and to me known to be the same persons who executed the foregoing Memorandum of Agreement, consisting of the pages herein, and who acknowledged that the same is their free and voluntary act and deed and that of the entities they represent.',
  })
  blocks.push({
    kind: 'paragraph',
    text: 'WITNESS MY HAND AND SEAL on the date and place first written above.',
  })
  blocks.push({ kind: 'spacer' })
  blocks.push({
    kind: 'signature',
    label: '',
    lines: [
      { name: '', position: 'Notary Public', email: '', rule: true },
      { name: 'Doc. No. ______;  Page No. ______;  Book No. ______;', position: 'Series of ______.', email: '', rule: false },
    ],
  })

  return blocks
}
