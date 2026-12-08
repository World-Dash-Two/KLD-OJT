import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Certificate, Requirement, User } from '../models.js'

export const studentsRouter = Router()

/**
 * Students who have finished their required hours at a company.
 *
 * NOTE(review): this is the ONLY eligibility rule enforced. The UI copy says
 * "DTR, Narrative Report and Supervisor Evaluation verified" — nothing here or
 * in routes/certificates.js checks post-OJT requirement status, so a student
 * can be issued a COC with every deliverable rejected. Either enforce phase:'post'
 * verification here, or fix the copy to describe hours-only eligibility.
 *
 * `certificateIssued` is computed here so the certificate screen does not have
 * to cross-reference two lists on the client.
 */
studentsRouter.get('/eligible', requireCoordinator, async (_req, res, next) => {
  try {
    const students = await User.find({
      role: 'student',
      company: { $ne: null },
      $expr: { $gte: ['$completedHours', '$requiredHours'] },
    })
      .populate('company', 'name')
      .sort({ name: 1 })
      .lean()

    const certificates = await Certificate.find({
      student: { $in: students.map(student => student._id) },
    }).select('student').lean()
    const issuedFor = new Set(certificates.map(certificate => String(certificate.student)))

    res.json({
      students: students.map(student => ({
        id: String(student._id),
        name: student.name,
        studentId: student.studentId ?? '',
        company: student.company?.name ?? '',
        field: student.field ?? '',
        completed: student.completedOn ?? '',
        completedHours: student.completedHours,
        requiredHours: student.requiredHours,
        certificateIssued: issuedFor.has(String(student._id)),
      })),
    })
  } catch (error) {
    next(error)
  }
})

/** Everyone on the deployment tracker, with requirement progress counted. */
studentsRouter.get('/', requireCoordinator, async (_req, res, next) => {
  try {
    const students = await User.find({ role: 'student' })
      .populate('company', 'name')
      .sort({ name: 1 })
      .lean()

    const counts = await Requirement.aggregate([
      { $match: { phase: 'pre' } },
      { $group: { _id: { student: '$student', status: '$status' }, count: { $sum: 1 } } },
    ])

    res.json({
      students: students.map(student => {
        const rows = counts.filter(entry => String(entry._id.student) === String(student._id))
        const verified = rows.find(entry => entry._id.status === 'Verified')?.count ?? 0
        const total = rows.reduce((sum, entry) => sum + entry.count, 0)
        return {
          id: String(student._id),
          name: student.name,
          email: student.email,
          studentId: student.studentId ?? '',
          company: student.company?.name ?? '',
          field: student.field ?? '',
          verifiedRequirements: verified,
          requiredRequirements: total,
          completedHours: student.completedHours,
          requiredHours: student.requiredHours,
        }
      }),
    })
  } catch (error) {
    next(error)
  }
})

/**
 * The details a generated document needs, which the student owns.
 *
 * Kept on the student's own record and writable only by that student, because
 * these strings are printed verbatim on a Letter of Intent that goes to a host
 * partner. A coordinator cannot edit them: the point of the letter is that the
 * student states their own particulars.
 */
const PROFILE_FIELDS = [
  'program', 'yearLevel', 'section', 'contactNumber', 'homeAddress',
  'startDate', 'endDate',
]

studentsRouter.patch('/me/profile', requireAuth, async (req, res, next) => {
  try {
    const updates = {}
    for (const field of PROFILE_FIELDS) {
      if (req.body[field] === undefined) continue
      const value = req.body[field]
      if (value === null || value === '') {
        updates[field] = null
      } else if (field === 'startDate' || field === 'endDate') {
        const date = new Date(value)
        if (Number.isNaN(date.getTime())) {
          return res.status(400).json({ error: `${field} is not a valid date` })
        }
        updates[field] = date
      } else {
        if (typeof value !== 'string') {
          return res.status(400).json({ error: `${field} must be text` })
        }
        if (value.length > 200) {
          return res.status(400).json({ error: `${field} is too long` })
        }
        updates[field] = value.trim()
      }
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('name email studentId program yearLevel section contactNumber homeAddress startDate endDate role').lean()

    res.json({ student: updated })
  } catch (error) {
    next(error)
  }
})
