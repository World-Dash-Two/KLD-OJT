import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Requirement, StoredFile, User } from '../models.js'
import { reviewSchema, uploadSchema } from '../validation.js'

/**
 * Accepts only PDF, PNG and JPEG, and only up to 10 MB.
 *
 * Returns `{ ok: true, mimeType }` or `{ ok: false, error }` so the caller can
 * answer with the reason rather than a generic rejection.
 */
/**
 * The largest scan a student may upload.
 *
 * 10 MB is generous for a scanned receipt. Vercel caps the body of a serverless
 * request at 4.5 MB *including* the base64 envelope, which costs about a third of
 * the size, so a 10 MB file could never arrive there and the student would see a
 * host error page instead of a clear message. Deployed builds therefore lower the
 * ceiling to 3 MB (4.0 MB encoded), and the API refuses anything larger with a
 * sentence the student can act on. Running the server yourself keeps 10 MB.
 */
const MEGABYTE = 1024 * 1024
export const MAX_UPLOAD_BYTES = process.env.VERCEL
  ? 3 * MEGABYTE
  : 10 * MEGABYTE
export const MAX_UPLOAD_MEGABYTES = MAX_UPLOAD_BYTES / MEGABYTE

export function inspectUpload(bytes, filename) {
  if (!bytes.length) return { ok: false, error: 'The uploaded file is empty.' }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    const megabytes = (bytes.length / (1024 * 1024)).toFixed(1)
    return {
      ok: false,
      error: `That file is ${megabytes} MB. The limit is ${MAX_UPLOAD_MEGABYTES} MB.`,
    }
  }

  // Magic numbers. A file renamed from .exe to .pdf fails here.
  const isPdf = bytes.subarray(0, 5).toString('latin1') === '%PDF-'
  const isPng = bytes[0] === 0x89 && bytes.subarray(1, 4).toString('latin1') === 'PNG'
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff

  if (isPdf) return { ok: true, mimeType: 'application/pdf' }
  if (isPng) return { ok: true, mimeType: 'image/png' }
  if (isJpeg) return { ok: true, mimeType: 'image/jpeg' }

  return {
    ok: false,
    error: `${filename} is not a PDF, PNG or JPEG. Upload a scan of the signed document in one of those formats.`,
  }
}

export const requirementsRouter = Router()

/**
 * The coordinator's queue labels a few documents differently from the student's
 * checklist. That mapping used to live in App.tsx because a verdict arrived with
 * the queue's label and had to be translated before it could be applied. It
 * belongs here now, next to the database write that depends on it.
 */
// Rows the seed created under a short queue label get mapped back onto the
// student's canonical checklist name so the verdict lands on the right document.
const QUEUE_TO_REQUIREMENT_LABEL = {
  'Signed Letter of Intent': 'Signed Letter of Intent (LOI)',
  'Medical Clearance': 'Medical Clearance / Health Certificate',
  'Student Insurance Policy': 'Student Insurance Policy / Official Receipt',
  'Signed KLD MOA': 'Signed KLD Memorandum of Agreement (MOA)',
  'Parent Consent Form': "Parent's / Guardian's Consent Form (Signed)",
}

function toClient(requirement) {
  return {
    id: String(requirement._id),
    name: requirement.name,
    phase: requirement.phase,
    file: requirement.file,
    /** Whether bytes are stored, so the UI can enable Download only when it works. */
    hasFile: Boolean(requirement.fileId),
    status: requirement.status,
    remarks: requirement.remarks ?? null,
    submittedAt: requirement.submittedAt,
  }
}

/** A student's own checklist. Filters by phase so the two screens stay separate. */
requirementsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { phase } = req.query
    const filter = { student: req.user._id }
    if (phase === 'pre' || phase === 'post') filter.phase = phase

    const requirements = await Requirement.find(filter).sort({ order: 1 }).lean()
    res.json({ requirements: requirements.map(toClient) })
  } catch (error) {
    next(error)
  }
})

/**
 * Uploading a document. When contentBase64 is present the bytes are verified
 * (magic numbers + 10 MB cap) and stored as a StoredFile; the checklist row then
 * points at it via fileId, and old bytes are deleted on replacement. When only a
 * filename is sent (coordinator-side flows), the row records the name so the
 * queue can still show a submission — hasFile stays false until real bytes arrive.
 */
requirementsRouter.post('/:id/upload', requireAuth, async (req, res, next) => {
  try {
    const parsed = uploadSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }

    const requirement = await Requirement.findOne({
      _id: req.params.id,
      student: req.user._id,
    })
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' })

    /**
     * If the request carried bytes, decode and store them. The client sends the
     * file base64-encoded inside the JSON body because that needs no multipart
     * parser dependency and keeps one request shape for every route.
     *
     * Type and size are re-checked here. The browser's `accept` attribute is only
     * a hint for the file picker; a request made with curl can claim anything, so
     * the server must decide for itself. The declared MIME type is not trusted
     * either — the leading bytes are compared against the signatures of the
     * formats this endpoint accepts, and PNG/JPEG are re-encoded by the browser
     * often enough that only the containers are checked.
     */
    let storedFileId = requirement.fileId ?? null
    if (parsed.data.contentBase64) {
      const bytes = Buffer.from(parsed.data.contentBase64, 'base64')
      const check = inspectUpload(bytes, parsed.data.file)
      if (!check.ok) return res.status(400).json({ error: check.error })

      // Replacing a submission deletes the previous bytes rather than orphaning
      // them; nothing else references a StoredFile.
      if (requirement.fileId) await StoredFile.deleteOne({ _id: requirement.fileId }).catch(() => {})

      const stored = await StoredFile.create({
        student: req.user._id,
        filename: parsed.data.file,
        mimeType: check.mimeType,
        size: bytes.length,
        data: bytes,
      })
      storedFileId = stored._id
    }

    requirement.file = parsed.data.file
    requirement.fileId = storedFileId
    requirement.status = 'Pending Review'
    // A resubmission clears the old rejection: leaving the remark attached to a
    // document that is no longer rejected would confuse the student.
    requirement.remarks = undefined
    requirement.submittedAt = new Date()
    requirement.reviewedBy = null
    requirement.reviewedAt = null
    await requirement.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Uploaded a requirement',
      target: `${requirement.name} (${parsed.data.file})`,
      ipAddress: req.ip ?? '',
    })

    res.json({ requirement: toClient(requirement) })
  } catch (error) {
    next(error)
  }
})

/**
 * Streams the stored bytes back.
 *
 * A student may read their own upload; a coordinator may read any, because
 * verifying a document without being able to open it is not verification. The
 * filename is sent as an attachment with a sanitised name — the stored one can
 * contain quotes or slashes and would otherwise let a crafted name break the
 * Content-Disposition header.
 */
requirementsRouter.get('/:id/file', requireAuth, async (req, res, next) => {
  try {
    const requirement = await Requirement.findById(req.params.id).lean()
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' })

    const isOwner = String(requirement.student) === String(req.user._id)
    if (!isOwner && req.user.role !== 'coordinator') {
      return res.status(403).json({ error: 'You cannot read this document' })
    }
    if (!requirement.fileId) {
      return res.status(404).json({ error: 'No file has been uploaded for this requirement yet' })
    }

    /**
     * Deliberately NOT `.lean()`. A lean query returns the raw BSON `Binary`
     * wrapper rather than a Node Buffer: its `.length` is a function, so the
     * Content-Length header was filled with NaN while `res.send` serialised
     * nothing — the browser saved a 0-byte file and the download looked like it
     * had worked. A hydrated document casts `data` to a real Buffer.
     */
    const stored = await StoredFile.findById(requirement.fileId).select('+data')
    if (!stored) return res.status(404).json({ error: 'The stored file is missing' })

    const bytes = Buffer.from(stored.data)
    const safeName = String(stored.filename).replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'document'
    res.setHeader('Content-Type', stored.mimeType)
    res.setHeader('Content-Length', bytes.length)
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`)
    // Uploaded content is never executed by this origin; do not let a browser
    // guess a different type for it.
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.send(bytes)
  } catch (error) {
    next(error)
  }
})

/** The coordinator's verification queue: everything waiting on a decision. */
requirementsRouter.get('/queue', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const rows = await Requirement.find({ status: 'Pending Review' })
      .populate('student', 'name studentId')
      .sort({ submittedAt: 1 })
      .lean()

    res.json({
      queue: rows
        .filter(r => r.student)
        .map(r => ({
          id: String(r._id),
          studentName: r.student.name,
          studentId: r.student.studentId ?? '',
          document: r.name,
          submittedAt: r.submittedAt,
          status: r.status,
        })),
    })
  } catch (error) {
    next(error)
  }
})

/**
 * The coordinator's verdict. Authorization and business rules both live here:
 * a student can never call this, and a rejection without a remark is refused by
 * the schema before it reaches the database.
 */
requirementsRouter.post('/:id/review', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { decision, remarks } = parsed.data

    const requirement = await Requirement.findById(req.params.id).populate('student', 'name')
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' })

    /**
     * Translate the queue label back to the student's checklist label when the two
     * differ, so the row updated is the one the student is looking at.
     *
     * This used to rename the reviewed row to the canonical name. Once every
     * student has a full checklist that collided with the unique index on
     * (student, phase, name): the canonical row already existed, so saving a
     * renamed duplicate threw and the coordinator got a 500 while the student's
     * real row stayed untouched. The verdict now moves to the canonical row
     * instead, and the stale placeholder is removed.
     */
    const canonicalName = QUEUE_TO_REQUIREMENT_LABEL[requirement.name] ?? requirement.name
    const subject = requirement.student._id ?? requirement.student
    if (canonicalName !== requirement.name) {
      const canonical = await Requirement.findOne({ student: subject, name: canonicalName })
      if (canonical) {
        canonical.status = decision
        canonical.remarks = decision === 'Rejected' ? remarks : undefined
        canonical.reviewedBy = req.user._id
        canonical.reviewedAt = new Date()
        canonical.file = canonical.file || requirement.file
        await canonical.save()
        // The placeholder row that carried the queue label is no longer needed.
        await Requirement.deleteOne({ _id: requirement._id })

        await Activity.create({
          actor: req.user.name,
          actorId: req.user._id,
          action: decision === 'Verified' ? 'Approved a document' : 'Rejected a document',
          target: `${requirement.student?.name ?? 'student'} — ${canonicalName}`,
          ipAddress: req.ip ?? '',
        })

        return res.json({ requirement: toClient(canonical) })
      }
    }

    requirement.status = decision
    requirement.remarks = decision === 'Rejected' ? remarks : undefined
    requirement.reviewedBy = req.user._id
    requirement.reviewedAt = new Date()
    await requirement.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: decision === 'Verified' ? 'Approved a document' : 'Rejected a document',
      target: `${requirement.student?.name ?? 'Student'} — ${requirement.name}`,
      ipAddress: req.ip ?? '',
    })

    res.json({ requirement: toClient(requirement) })
  } catch (error) {
    next(error)
  }
})

/** Coordinator view of one student's full checklist. */
requirementsRouter.get('/student/:studentId', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const student = await User.findById(req.params.studentId).lean()
    if (!student) return res.status(404).json({ error: 'Student not found' })
    const requirements = await Requirement.find({ student: student._id })
      .sort({ phase: 1, order: 1 })
      .lean()
    res.json({
      student: { id: String(student._id), name: student.name },
      requirements: requirements.map(toClient),
    })
  } catch (error) {
    next(error)
  }
})
