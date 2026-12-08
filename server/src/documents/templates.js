/**
 * The four KLD institutional document templates, transcribed from the office's
 * own forms.
 *
 * These are held as data rather than as JSX or as PDF-drawing calls for one
 * reason: the wording is institutional and must not drift. Keeping the text in
 * one place means the on-screen preview, the PDF and the printed copy all render
 * the same strings, and a correction is a one-line edit rather than four.
 *
 * Placeholders use Python-style braces so a missing value is obvious during
 * rendering: `{student.name}` resolves, and an empty optional field becomes a
 * printed blank line, the way the paper form works.
 */

/**
 * The signatory chain is the same on several forms and changes when a person
 * changes post, so every name lives here instead of being repeated inline.
 */
export const SIGNATORIES = {
  ccrilDirector: {
    name: 'JANINE M. REUTA, MAEd, LPT',
    position: 'Director, Center for Community Relations, Internationalization and Linkages',
    email: 'ccril@kld.edu.ph',
  },
  ccrilOic: {
    name: 'JANINE M. REUTA, MAEd, LPT',
    position: 'OIC, Center for Community Relations, Internationalization and Linkages',
    email: 'ccril@kld.edu.ph',
  },
  vpResearch: {
    name: 'DR. ERNESTO L. BASTIDA, JR., LPT',
    position: 'Vice President, Research, Innovation, and Internationalization',
    email: 'ovprii@kld.edu.ph',
  },
  vpAcademics: {
    name: 'MA. VICTORIA C. BALBIO, MBA, MAEd, LPT',
    position: 'OIC, Office of the Vice President for Academics & Programs Implementation',
    email: '',
  },
  president: {
    name: 'DR. JUANITO O. CABANIAS, LPT',
    position: 'President / College Administrator',
    email: 'otp@kld.edu.ph',
  },
}

export const INSTITUTION = {
  name: 'KOLEHIYO NG LUNGSOD NG DASMARIÑAS',
  shortName: 'KLD',
  address: 'Brgy. Burol Main, City of Dasmariñas, Cavite 4114',
  website: 'www.kld.edu.ph',
  ccrilEmail: 'ccril@kld.edu.ph',
}

/* -------------------------------------------------------------------------
 * 1. Letter of Introduction / Intent for Collaboration
 * ---------------------------------------------------------------------- */

export const INTRODUCTION_LETTER = {
  id: 'introduction',
  title: 'Letter of Introduction / Intent for Collaboration',
  /** Who may issue it: an office, not a student. */
  audience: 'coordinator',
  sections: [
    { type: 'heading', lines: ['{officeName}', '{unitName}'] },
    { type: 'text', lines: ['{date}'] },
    { type: 'heading', lines: ['{partner.officerName}', '{partner.officerPosition}', '{partner.name}', '{partner.address}'] },
    { type: 'text', lines: ['Dear {partner.salutation}:'] },
    { type: 'text', lines: ['Greetings of collaboration and goodwill from the Kolehiyo ng Lungsod ng Dasmariñas!'] },
    {
      type: 'text',
      lines: [
        'On behalf of {officeName}, which aims for {officePurpose}, we take this opportunity to formally introduce our institution to {partner.label}.',
        'KLD is a locally funded higher educational institution in the City of Dasmariñas, Cavite, Philippines, guided by its vision of becoming a transformative institution of higher learning that strategically contributes to the knowledge-based economy of the city and proactively responds to the needs of the community. Anchored on its mission of promoting quality and equity in higher education that upholds transformative leadership, community-benefited outputs, and research-oriented academic programs, and guided by its core values of Knowledge, Leadership, and Dedication, the college pursues its institutional goals to educate, empower, and engage learners toward holistic development and meaningful public service.',
        'The {officeName} currently offers {programs}. This/These {programs} anchor KLD’s growing commitment to producing {purpose} for the City of Dasmariñas and beyond.',
        'It is in this context that we respectfully write to express our sincere interest in exploring possible {collaborationType} collaboration with your esteemed {partner.label} toward {goal}, particularly for the program/s named above. We are interested in the following areas of cooperation:',
      ],
    },
    {
      type: 'bullets',
      items: [
        'Faculty and student exchange',
        'Joint research and publication',
        'Training seminars, and capacity-building opportunities',
        'Curriculum enrichment and program benchmarking',
        'Internship, practicum, and immersion programs',
        'Community extension and public service initiatives',
        '{programSpecificActivity}',
      ],
    },
    {
      type: 'text',
      lines: [
        'At this stage, should an opportunity arise to develop a specific collaborative activity, we would welcome the chance to discuss the details and arrangements further, with a view toward formalizing our partnership through a Memorandum of Understanding.',
        'We believe this initial exchange would serve as a good starting point for a meaningful and mutually beneficial relationship between our institutions. For correspondence, you may reach us through {contactPerson} at {contactEmail} and the Center for Community Relations, Internationalization and Linkages (CCRIL) at ccril@kld.edu.ph. More information about KLD, its institutes, and its programs is available at www.kld.edu.ph.',
        'We sincerely thank you for your time and kind consideration, and we look forward to a favorable response from your esteemed {partner.label}.',
        'Thank you very much.',
      ],
    },
  ],
  /** "Regally" is the office's own closing word on all four forms. */
  closing: 'Regally,',
  signatureBlocks: [
    {
      label: 'Submitted:',
      signatories: [{ name: '{contactPerson}', position: '{contactPosition}', email: '{contactEmail}', signatureLine: true }],
    },
    { label: 'Concurred:', signatories: [SIGNATORIES.ccrilOic] },
    { label: 'Endorsed:', signatories: [SIGNATORIES.vpResearch] },
    { label: 'Recommended:', signatories: [SIGNATORIES.president] },
  ],
}

/* -------------------------------------------------------------------------
 * 2. Endorsement for Internship
 * ---------------------------------------------------------------------- */

export const ENDORSEMENT_LETTER = {
  id: 'endorsement',
  title: 'Endorsement for Internship',
  audience: 'coordinator',
  sections: [
    { type: 'text', lines: ['{date}'] },
    { type: 'heading', lines: ['{partner.officerName}', '{partner.officerPosition}', '{partner.name}', '{partner.address}'] },
    { type: 'heading', lines: ['Subject: ENDORSEMENT FOR INTERNSHIP'] },
    { type: 'text', lines: ['Dear {partner.salutation}:'] },
    { type: 'text', lines: ['Greetings from Kolehiyo ng Lungsod ng Dasmariñas (KLD)!'] },
    {
      type: 'text',
      lines: [
        'The {institute} respectfully endorses the student named below, who is seeking to undergo internship in your organization as a requirement for the completion of the degree program. The student has completed the prerequisites and documentary requirements for internship and is recommended for your consideration.',
      ],
    },
    {
      type: 'table',
      caption: 'Student endorsed',
      rows: [
        ['Name', '{student.name}'],
        ['Program', '{student.program}'],
        ['Year & Section', '{student.yearSection}'],
        ['Student Number', '{student.studentId}'],
        ['Prospective Office', '{student.field}'],
        ['Hours to be Rendered', '{student.requiredHours} hours'],
        ['Target / Expected Learning', '{student.expectedLearning}'],
      ],
    },
    {
      type: 'text',
      lines: [
        '{expectedLearningNote}',
        'This placement is covered by the Memorandum of Agreement between KLD and your organization. The student has been oriented on the rules of conduct, confidentiality, and data privacy, and remains under the supervision of the Institute while in training. The Institute Internship/Clinical Coordinator will monitor the student through site visits, calls, or online check-ins.',
        'We respectfully request that your office screen the student and inform us in writing, through an Acceptance Letter or email stating the start date, or a notice of non-acceptance.',
        'Thank you for your continued partnership in the development of our students.',
      ],
    },
  ],
  closing: 'Regally,',
  signatureBlocks: [
    {
      label: 'Concurred:',
      signatories: [{ name: '{coordinator.name}', position: 'Internship/Clinical Coordinator', email: '', signatureLine: true }],
    },
    {
      label: 'Endorsed:',
      signatories: [{ name: '{dean.name}', position: 'Dean', email: '', signatureLine: true }],
    },
    { label: 'Noted:', signatories: [SIGNATORIES.vpAcademics] },
    {
      label: 'Recommending Approval:',
      signatories: [SIGNATORIES.ccrilDirector],
    },
    { label: 'Approved:', signatories: [SIGNATORIES.president] },
  ],
}

/* -------------------------------------------------------------------------
 * 3. Memorandum of Agreement — the full 14-article instrument
 * ---------------------------------------------------------------------- */

export const MOA = {
  id: 'moa',
  title: 'Memorandum of Agreement',
  audience: 'coordinator',
  /**
   * The MoA is a legal instrument, so its text is reproduced as the office wrote
   * it. Fields in curly braces are the only parts that vary between placements.
   */
  articles: [
    {
      heading: 'ARTICLE I – PURPOSE AND SCOPE',
      clauses: [
        'Section 1. This Agreement provides the framework for the placement, training, supervision, and evaluation of KLD students enrolled in the Programs (the “Trainees”) at the HOST PARTNER.',
        'Section 2. This Agreement does not guarantee the placement of any particular student. The HOST PARTNER retains the right to screen each student and to accept or decline placement.',
      ],
    },
    {
      heading: 'ARTICLE II – TERM',
      clauses: [
        'Section 1. This Agreement takes effect upon signing and remains valid for {termYears}, unless earlier terminated under Article XIV.',
        'Section 2. It may be renewed by written agreement of the Parties. KLD, through the Center for Community Relations, Internationalization and Linkages (“CCRIL”), shall initiate renewal at least {renewalNoticeDays} before expiry.',
        'Section 3. Trainees already deployed at the time of expiry or termination may complete their required hours under the terms of this Agreement, unless their safety or welfare would be compromised.',
      ],
    },
    {
      heading: 'ARTICLE III – PLACEMENT PROCEDURE',
      clauses: [
        'Section 1. Each placement shall follow this procedure: (1) the student submits a Letter of Intent and Curriculum Vitae to the HOST PARTNER, together with the endorsement letter of the student’s Institute; (2) the Institute endorses the student to the HOST PARTNER after KLD has completed its document review and approval; (3) the HOST PARTNER screens the student and informs the Institute and CCRIL in writing (letter or email) of its acceptance with the start date, or of its non-acceptance; and (4) no Trainee shall report for training without the HOST PARTNER’s written acceptance.',
        'Section 2. For Trainees below eighteen (18) years old, KLD shall require a medical certificate and a notarized parental or guardian consent before deployment.',
        'Section 3. The HOST PARTNER shall conduct a pre-deployment orientation on its rules, conduct standards, safety, and reporting requirements.',
        'Section 4. The number of Trainees, departments, and training periods for each batch shall be agreed by the HOST PARTNER and the Institute concerned and stated in the acceptance letter.',
      ],
    },
    {
      heading: 'ARTICLE IV – RESPONSIBILITIES OF KLD',
      clauses: [
        'KLD, through the Institute and CCRIL, shall:',
        '1. endorse only students who have met the academic prerequisites and documentary requirements for internship;',
        '2. designate an Internship/Clinical Coordinator for each Institute as liaison with the HOST PARTNER, with CCRIL as the central office for this Agreement;',
        '3. orient Trainees on the objectives of the internship, professional ethics, discipline, confidentiality, and data privacy before deployment;',
        '4. provide the training plan, expected competencies, and evaluation forms;',
        '5. monitor Trainees through site visits, calls, or online check-ins, and coordinate with the HOST PARTNER on concerns raised;',
        '6. require Trainees to comply with the health, insurance, and other requirements applicable to their Program; and',
        '7. evaluate and credit the intern based on the HOST PARTNER’s evaluation and process the Trainee’s clearance.',
      ],
    },
    {
      heading: 'ARTICLE V – RESPONSIBILITIES OF THE HOST PARTNER',
      clauses: [
        'The HOST PARTNER shall:',
        '1. provide a safe, healthy, and conducive training environment;',
        '2. designate a qualified Supervisor for each Trainee or group of Trainees who, where the Program requires, is a licensed professional in good standing;',
        '3. assign tasks relevant to the Trainee’s Program and the training plan, and not use Trainees to replace regular employees or assign them unrelated work or work beyond their competence;',
        '4. allow Trainees to keep an accurate Daily Time Record (DTR) and weekly log, and certify the hours rendered;',
        '5. submit an evaluation of each Trainee, and issue a Certificate of Completion within {completionCertificateDays} working days after the required hours are completed;',
        '6. promptly inform KLD of absences, misconduct, accidents, or other incidents involving a Trainee; and',
        '7. allow KLD to monitor Trainees at the training site.',
      ],
    },
  ],
  /** Articles VI onward are held in one block; see MOA_REMAINING_ARTICLES. */
  closing: '',
  signatureBlocks: [],
}

/**
 * The remaining articles, kept separate only to keep the object above readable.
 * Transcribed verbatim from the office's form.
 */
export const MOA_REMAINING_ARTICLES = [
  {
    heading: 'ARTICLE VI – RESPONSIBILITIES OF TRAINEES',
    clauses: [
      'Each Trainee shall, as a condition of placement:',
      '1. observe the policies, schedule, dress code, and safety rules of the HOST PARTNER and the KLD Student Handbook;',
      '2. keep the DTR and weekly log, and submit the required reports to KLD and the HOST PARTNER;',
      '3. sign a Data Privacy / Confidentiality Undertaking when the placement involves sensitive data or systems;',
      '4. comply with the health, insurance, and other requirements set by KLD and the HOST PARTNER;',
      '5. report any accident, incident, or concern immediately to the Supervisor and the Institute Internship/Clinical Coordinator; and',
      '6. take due care of the property of the HOST PARTNER and return all its property upon completion of training.',
    ],
  },
  {
    heading: 'ARTICLE VII – TRAINING HOURS AND PROGRAM-SPECIFIC REQUIREMENTS',
    clauses: [
      'Section 1. The required internship hours for each Program are those in the approved curriculum and applicable CHED and regulatory standards. The schedule shall be stated in the acceptance letter.',
      'Section 2. Training shall not exceed eight (8) hours a day. Overtime, night, weekend, or holiday work shall not be required unless the Program’s training design so requires (e.g., clinical rotations), with the consent of the Institute and adequate supervision.',
      'Section 3. Nothing in this Agreement authorizes a Trainee to practice a regulated profession independently. Trainees in health, psychology, and social work programs shall perform only tasks within their scope of competence and under the direct supervision of a licensed professional.',
    ],
  },
  {
    heading: 'ARTICLE VIII – SUPERVISION, MONITORING, AND EVALUATION',
    clauses: [
      'Section 1. The Supervisor shall direct and evaluate the Trainee’s day-to-day work and give feedback on performance.',
      'Section 2. The HOST PARTNER shall submit a midterm and final evaluation using the form provided by KLD. The Institute Internship/Clinical Coordinator shall submit a monitoring report to CCRIL.',
      'Section 3. The Parties may meet periodically to review the effectiveness of the training and to address issues that arise.',
    ],
  },
  {
    heading: 'ARTICLE IX – DATA PRIVACY AND CONFIDENTIALITY',
    clauses: [
      'Section 1. The Parties and the Trainees shall comply with Republic Act No. 10173 (Data Privacy Act of 2012), its Implementing Rules and Regulations, and the issuances of the National Privacy Commission.',
      'Section 2. Trainees shall keep confidential all non-public information of the HOST PARTNER, its clients, patients, and stakeholders, and use it only for the training. This obligation survives the end of the training and this Agreement for {confidentialityYears}, or longer where required by law.',
      'Section 3. KLD shall share Trainees’ personal data with the HOST PARTNER only as needed for the placement. The HOST PARTNER shall use such data only for that purpose and protect it with reasonable safeguards.',
      'Section 4. Where a Trainee has access to patient, client, student, or other sensitive personal information, access shall be limited to what is necessary and supervised. Trainees shall not copy, photograph, or remove records or data.',
      'Section 5. Each Party shall promptly notify the other of any actual or suspected personal data breach involving a Trainee or data handled in the internship.',
    ],
  },
  {
    heading: 'ARTICLE X – INSURANCE, HEALTH, SAFETY, AND LIABILITY',
    clauses: [
      'Section 1. The HOST PARTNER shall provide a safe workplace, a safety orientation, and the protective equipment appropriate to the tasks assigned.',
      'Section 2. Trainees are encouraged to secure accident or personal insurance for the duration of the internship, subject to KLD policy.',
      'Section 3. Each Party is responsible for the acts and omissions of its own personnel. The HOST PARTNER is responsible for damage caused by its negligence or its failure to observe safety standards. A Trainee is responsible for damage to the HOST PARTNER’s property caused by the Trainee’s willful act or gross negligence, subject to due process.',
      'Section 4. Any accident or injury involving a Trainee shall be reported to the Institute within twenty-four (24) hours.',
    ],
  },
  {
    heading: 'ARTICLE XI – NATURE OF RELATIONSHIP',
    clauses: [
      'Section 1. Trainees are students of KLD and not employees of the HOST PARTNER. No employer-employee relationship arises from this Agreement or the internship, and Trainees are not entitled to wages or employee benefits.',
      'Section 2. The HOST PARTNER may voluntarily grant allowances, meals, transportation, or other support.',
      'Section 3. This Agreement does not create a partnership, joint venture, or agency between the Parties, and is not exclusive; each Party may enter into similar agreements with others.',
    ],
  },
  {
    heading: 'ARTICLE XII – INTELLECTUAL PROPERTY',
    clauses: [
      'Section 1. Work outputs created by a Trainee for the HOST PARTNER in the course of the internship shall belong to the HOST PARTNER, without prejudice to the Trainee’s right to be credited where appropriate.',
      'Section 2. Each Party retains ownership of its pre-existing intellectual property. A Trainee may refer to its institute in academic requirements, subject to the confidentiality obligations in Article IX and, where necessary, the HOST PARTNER’s prior written consent.',
    ],
  },
  {
    heading: 'ARTICLE XIII – CONDUCT AND DISCIPLINE',
    clauses: [
      'Section 1. Trainees are bound by the reasonable rules of the HOST PARTNER and by the KLD Student Handbook and code of conduct.',
      'Section 2. The Parties shall not tolerate harassment, discrimination, or abuse of any Trainee or by any Trainee, and shall observe Republic Act No. 11313 (Safe Spaces Act) and Republic Act No. 7877 (Anti-Sexual Harassment Act). The HOST PARTNER shall allow Trainees to report such incidents to the Institute.',
      'Section 3. The HOST PARTNER may suspend or remove a Trainee for serious violation of its rules after informing the Institute. KLD shall then act on the matter under its own rules, with due process for the Trainee.',
      'Section 4. KLD may withdraw a Trainee for reasons of safety, welfare, or academic standing, after informing the HOST PARTNER.',
    ],
  },
  {
    heading: 'ARTICLE XIV – TERMINATION',
    clauses: [
      'Section 1. Either Party may terminate this Agreement upon {terminationNoticeDays} written notice to the other.',
      'Section 2. Either Party may terminate immediately upon written notice if the other commits a material breach not cured within fifteen (15) days of notice, or if continued performance becomes unlawful.',
      'Section 3. Termination does not affect obligations that by their nature survive, including those on confidentiality, data privacy, and liability for prior acts.',
    ],
  },
  {
    heading: 'ARTICLE XV – DISPUTE RESOLUTION',
    clauses: [
      'Section 1. The Parties shall first try to settle any dispute amicably through consultation between the Director of CCRIL (with the Institute concerned) and the HOST PARTNER’s authorized representative.',
      'Section 2. If not resolved within {disputeResolutionDays}, the dispute shall be brought exclusively before the proper courts of the City of Dasmariñas, Cavite.',
    ],
  },
  {
    heading: 'ARTICLE XVI – GENERAL PROVISIONS',
    clauses: [
      'Section 1. Amendment. This Agreement may be amended only in writing signed by both Parties.',
      'Section 2. Separability. If any provision is held invalid, the rest of the Agreement remains in force.',
      'Section 3. Non-assignment. Neither Party may assign its rights or obligations under this Agreement without the other’s written consent.',
      'Section 4. Notices and contact persons. Notices shall be in writing and sent to the addresses in this Agreement. Contact persons: for KLD, {contactPerson}, {contactPosition}, {contactEmail}; for the HOST PARTNER, {partner.officerName}, {partner.officerPosition}.',
      'Section 5. Use of names and logos. Neither Party shall use the other’s name or logo for publicity without prior written consent.',
      'Section 6. Force majeure. If a calamity, public health emergency, or other event beyond a Party’s control prevents performance, the Parties may suspend the training or agree on alternative arrangements, such as remote or modified internship.',
      'Section 7. Entire agreement. This Agreement and its Annexes are the entire agreement of the Parties on its subject matter. It may be signed in counterparts.',
    ],
  },
]

/* -------------------------------------------------------------------------
 * 4. Student Letter of Intent
 * ---------------------------------------------------------------------- */

export const LETTER_OF_INTENT = {
  id: 'letter-of-intent',
  title: 'Letter of Intent',
  audience: 'student',
  sections: [
    { type: 'text', lines: ['Date: {date}'] },
    { type: 'heading', lines: ['{partner.officerName}', '{partner.officerPosition}', '{partner.name}', '{partner.address}'] },
    { type: 'text', lines: ['Dear Sir/Madam:'] },
    { type: 'text', lines: ['Greetings from Kolehiyo ng Lungsod ng Dasmariñas!'] },
    {
      type: 'text',
      lines: [
        'I am {student.name}, a {student.yearLevel} year student of the {student.program} under the {student.institute} of Kolehiyo ng Lungsod ng Dasmariñas (KLD), Student No. {student.studentId}. I am writing to express my intent to undergo my internship at your organization as partial fulfillment of the requirements of my degree program.',
        'I am respectfully requesting to be considered for a training period of {student.requiredHours} hours, tentatively from {student.startDate} to {student.endDate}, in a department or a role that best suit my knowledge and skills.',
        'I believe that my knowledge and skills in {student.skills} will allow me to contribute meaningfully to your organization while I gain practical experience in my chosen field.',
        'I understand that my acceptance is subject to your screening and approval, and that my placement is covered by a Memorandum of Agreement between KLD and your organization. Should I be accepted, I commit to observe your rules and policies, to keep confidential all information entrusted to me, and to comply with all requirements of the training. Attached for your reference are my Curriculum Vitae and the Endorsement Letter from my Institute.',
        'Thank you for your time and consideration. I look forward to your favorable response.',
      ],
    },
  ],
  closing: 'Regally,',
  signatureFields: [
    'Signature over Printed Name',
    'Program / Year & Section: {student.programYearSection}',
    'Contact Number: {student.contactNumber}   Email: {student.email}',
    'Home Address: {student.homeAddress}',
  ],
}

/** Everything the generator can produce, keyed by the value stored in the DB. */
export const DOCUMENT_TEMPLATES = {
  'letter-of-intent': LETTER_OF_INTENT,
  endorsement: ENDORSEMENT_LETTER,
  moa: MOA,
  introduction: INTRODUCTION_LETTER,
}

/**
 * Ways of addressing a partner contact, derived from a name rather than stored,
 * so a name like "Dr. Elena R. Villanueva" becomes "Dr. Villanueva".
 */
export function salutationFor(name, position) {
  if (!name) return 'Sir/Madam'
  const trimmed = String(name).trim()
  const honorificMatch = /^(Dr|Mr|Ms|Mrs|Engr|Atty|Prof)\.?\s+/i.exec(trimmed)
  const parts = trimmed.replace(/^[^A-Za-z]+/, '').split(/\s+/).filter(Boolean)
  const surname = parts.length ? parts[parts.length - 1] : trimmed
  if (honorificMatch) return `${honorificMatch[1]}. ${surname}`
  if (/female|she\b|her\b/i.test(position ?? '')) return `Ms. ${surname}`
  return `Mr. ${surname}`
}
