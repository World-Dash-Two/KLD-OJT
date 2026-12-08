import { z } from 'zod'

/**
 * Every write path validates here before it reaches Mongoose. Mongoose would
 * catch most of this too, but validating at the edge returns a clean 400 with a
 * field name instead of a 500 with a driver error.
 */

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  studentId: z.string().trim().max(40).optional(),
})

export const companyCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  address: z.string().trim().min(2).max(200),
  contactPerson: z.string().trim().min(2).max(120),
  field: z.string().trim().min(2).max(80),
  quota: z.coerce.number().int().min(0).max(10_000),
  occupied: z.coerce.number().int().min(0).max(10_000).default(0),
  status: z.enum(['ACTIVE', 'FULL', 'INACTIVE']).optional(),
})

/** Partial so PATCH can send one field, but nothing is allowed to be empty. */
export const companyUpdateSchema = companyCreateSchema.partial().refine(
  value => Object.keys(value).length > 0,
  { message: 'No fields to update' },
)

export const reserveSlotSchema = z.object({
  companyId: z.string().trim().min(1, 'A company must be chosen'),
})

/**
 * The coordinator's verdict. `Rejected` must carry a reason, because a student
 * has no way to act on a rejection that does not say what to fix.
 */
export const reviewSchema = z
  .object({
    decision: z.enum(['Verified', 'Rejected']),
    remarks: z.string().trim().max(500).optional(),
  })
  .refine(v => v.decision !== 'Rejected' || (v.remarks && v.remarks.length > 0), {
    message: 'A remark is required when rejecting a document',
    path: ['remarks'],
  })

export const uploadSchema = z.object({
  file: z.string().trim().min(1, 'A filename is required').max(260),
  /**
   * The file's bytes, base64-encoded. Optional so a client can record a filename
   * without attaching content — the coordinator-side flow does that — but when it
   * is present the route stores and serves the real document.
   *
   * 10 MB of bytes becomes roughly 13.4 MB of base64, so the string is capped a
   * little above that rather than at the exact encoded length.
   */
  contentBase64: z
    .string()
    // The route re-checks the decoded size against MAX_UPLOAD_BYTES, which is what
    // decides the message the student sees; this is only a guard on the string.
    .max(14_000_000, 'That file is too large for this server.')
    .optional(),
})

export const issueCertificatesSchema = z.object({
  studentIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one student'),
})

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

/**
 * Issuing a generated document.
 *
 * Both ids are optional: a coordinator may issue an endorsement for the student's
 * own recorded placement, or name a specific student and company.
 */
export const issueDocumentSchema = z.object({
  studentId: z.string().trim().min(1).optional(),
  companyId: z.string().trim().min(1).optional(),
})
