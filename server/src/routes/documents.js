import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Company, IssuedDocument, User } from '../models.js'
import { renderTemplate } from '../documents/render.js'
import { renderPdf } from '../documents/pdf.js'
import { DOCUMENT_TEMPLATES } from '../documents/templates.js'
import { issueDocumentSchema } from '../validation.js'

export const documentsRouter = Router()

/**
 * Documents the signed-in account is allowed to generate.
 *
 * A student may produce only their own Letter of Intent — the other three are
 * institutional instruments that an office issues, and letting a student generate
 * an endorsement letter or an MoA would be a forgery path, not a feature.
 */
documentsRouter.get('/templates', requireAuth, (req, res) => {
  const allowed = Object.values(DOCUMENT_TEMPLATES)
    .filter(template => (req.user.role === 'coordinator' ? true : template.audience === 'student'))
    .map(template => ({
      id: template.id,
      title: template.title,
      audience: template.audience,
    }))
  res.json({ templates: allowed })
})

/**
 * Gathers the records a template needs.
 *
 * `studentId` is honoured only for a coordinator. A student is always rendered
 * against their own record, whatever the request asks for, so the query parameter
 * cannot be used to read someone else's details into a letter.
 */
async function loadContext(req) {
  const requestedStudentId = req.query.studentId
  const studentId = req.user.role === 'coordinator' ? requestedStudentId : req.user._id
  const companyId = req.query.companyId

  const student = studentId ? await User.findById(studentId).lean() : null
  let company = companyId ? await Company.findById(companyId).lean() : null
  // Fall back to the student's own placement when no company was named.
  if (!company && student?.company) company = await Company.findById(student.company).lean()

  const coordinator = req.user.role === 'coordinator'
    ? req.user.toObject
      ? req.user
      : req.user
    : await User.findOne({ role: 'coordinator' }).lean()

  return { student, company, coordinator }
}

/** Renders a preview, returning the blocks rather than a file. */
documentsRouter.get('/:kind/preview', requireAuth, async (req, res, next) => {
  try {
    const template = DOCUMENT_TEMPLATES[req.params.kind]
    if (!template) return res.status(404).json({ error: 'Unknown document type' })
    if (template.audience === 'coordinator' && req.user.role !== 'coordinator') {
      return res.status(403).json({ error: 'Only a coordinator can generate this document' })
    }

    const context = await loadContext(req)
    const blocks = renderTemplate(req.params.kind, context)
    res.json({ blocks, title: template.title })
  } catch (error) {
    next(error)
  }
})

/** Streams the rendered PDF without storing it — the "print a draft" path. */
documentsRouter.get('/:kind/pdf', requireAuth, async (req, res, next) => {
  try {
    const template = DOCUMENT_TEMPLATES[req.params.kind]
    if (!template) return res.status(404).json({ error: 'Unknown document type' })
    if (template.audience === 'coordinator' && req.user.role !== 'coordinator') {
      return res.status(403).json({ error: 'Only a coordinator can generate this document' })
    }

    const context = await loadContext(req)
    const pdf = renderPdf(renderTemplate(req.params.kind, context))
    const slug = req.params.kind
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Length', pdf.length)
    res.setHeader('Content-Disposition', `attachment; filename="${slug}.pdf"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.send(Buffer.from(pdf))
  } catch (error) {
    next(error)
  }
})

/**
 * Renders and stores a document.
 *
 * Issuing is separate from printing on purpose: a letter that has gone to a host
 * partner must not change when the student later edits their profile, so the bytes
 * and the names they were rendered from are frozen here.
 */
documentsRouter.post('/:kind/issue', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const template = DOCUMENT_TEMPLATES[req.params.kind]
    if (!template) return res.status(404).json({ error: 'Unknown document type' })

    const parsed = issueDocumentSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }

    const context = await loadContext({
      ...req,
      query: { studentId: parsed.data.studentId, companyId: parsed.data.companyId },
    })
    if (!context.student) return res.status(404).json({ error: 'Student not found' })

    const pdf = renderPdf(renderTemplate(req.params.kind, context))
    const filename = `${req.params.kind}-${String(
      (context.student.name ?? 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    ).replace(/^-|-$/g, '')}.pdf`

    const issued = await IssuedDocument.create({
      kind: req.params.kind,
      student: context.student._id ?? null,
      company: context.company?._id ?? null,
      studentName: context.student.name ?? '',
      companyName: context.company?.name ?? null,
      filename,
      mimeType: 'application/pdf',
      size: pdf.length,
      data: Buffer.from(pdf),
      issuedBy: req.user._id,
      issuedByName: req.user.name,
    })

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Issued a document',
      target: `${template.title} — ${context.student.name}`,
      ipAddress: req.ip ?? '',
    })

    res.status(201).json({
      document: {
        id: String(issued._id),
        kind: issued.kind,
        title: template.title,
        studentName: issued.studentName,
        companyName: issued.companyName,
        filename: issued.filename,
        size: issued.size,
        issuedAt: issued.createdAt,
      },
    })
  } catch (error) {
    next(error)
  }
})

/** Documents already issued, newest first. A student sees only their own. */
documentsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'coordinator' ? {} : { student: req.user._id }
    if (req.query.kind) filter.kind = req.query.kind

    const rows = await IssuedDocument.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    res.json({
      documents: rows.map(row => ({
        id: String(row._id),
        kind: row.kind,
        title: DOCUMENT_TEMPLATES[row.kind]?.title ?? row.kind,
        studentName: row.studentName,
        companyName: row.companyName,
        filename: row.filename,
        size: row.size,
        issuedByName: row.issuedByName,
        issuedAt: row.createdAt,
      })),
    })
  } catch (error) {
    next(error)
  }
})

/** Downloads a stored issued document. */
documentsRouter.get('/:id/file', requireAuth, async (req, res, next) => {
  try {
    const issued = await IssuedDocument.findById(req.params.id).select('+data')
    if (!issued) return res.status(404).json({ error: 'Document not found' })

    const isOwner = String(issued.student) === String(req.user._id)
    if (!isOwner && req.user.role !== 'coordinator') {
      return res.status(403).json({ error: 'You cannot read this document' })
    }

    const bytes = Buffer.from(issued.data)
    const safeName = String(issued.filename).replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'document.pdf'
    res.setHeader('Content-Type', issued.mimeType)
    res.setHeader('Content-Length', bytes.length)
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.send(bytes)
  } catch (error) {
    next(error)
  }
})
