import mongoose from 'mongoose'

const { Schema, model } = mongoose

/**
 * Every collection is designed so the React app's existing TypeScript shapes map
 * onto it one-to-one. A field named `company` here becomes `company` in the JSON
 * response, so the front end does not need translation layers.
 */

/** An accredited Host Training Establishment with practicum capacity. */
const companySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    field: { type: String, required: true, trim: true },
    quota: { type: Number, required: true, min: 0 },
    occupied: { type: Number, required: true, min: 0, default: 0 },
    /**
     * Who the Endorsement Letter and Letter of Intent are addressed to. Held
     * separately from `contactPerson` because that field is the day-to-day
     * contact, who is often not the officer who signs.
     */
    officerName: { type: String, trim: true, default: null },
    officerPosition: { type: String, trim: true, default: null },
    /** Derived, never stored by hand: see the pre-validate hooks below. */
    available: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ['ACTIVE', 'FULL', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  { timestamps: true },
)

/**
 * `available` and `status` are derived from quota and occupied. Computing them in
 * a hook rather than trusting the client means the dashboard can never show a
 * company as ACTIVE while it has no slots left.
 */
companySchema.pre('validate', function deriveCapacity(next) {
  if (typeof this.quota === 'number' && typeof this.occupied === 'number') {
    if (this.occupied > this.quota) {
      const error = new Error(
        `Occupied (${this.occupied}) cannot exceed quota (${this.quota})`,
      )
      // A caller asking for impossible numbers is a client error, so the
      // error handler returns 400 instead of pretending the server broke.
      error.status = 400
      return next(error)
    }
    this.available = this.quota - this.occupied
    if (this.status !== 'INACTIVE') {
      this.status = this.available === 0 ? 'FULL' : 'ACTIVE'
    }
  }
  next()
})

companySchema.index({ name: 1 })
companySchema.index({ field: 1, status: 1 })

/**
 * A student account. `role` is deliberately an enum rather than a boolean so a
 * coordinator is a real identity, not a UI toggle. Passwords are stored only as
 * a bcrypt hash and are excluded from queries by default.
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    studentId: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'coordinator'], default: 'student' },
    /** Set when a student reserves a slot; null until then. */
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null },
    field: { type: String, default: null },
    completedHours: { type: Number, default: 0, min: 0 },
    requiredHours: { type: Number, default: 400, min: 0 },
    completedOn: { type: String, default: null },
    /**
     * Details the generated institutional documents need and the app did not
     * previously store. Every one is optional: the Letter of Intent and the
     * Endorsement Letter print blanks where a value is missing, which is exactly
     * what the paper forms do, rather than inventing a plausible-looking value.
     */
    program: { type: String, trim: true, default: null },
    yearLevel: { type: String, trim: true, default: null },
    section: { type: String, trim: true, default: null },
    contactNumber: { type: String, trim: true, default: null },
    homeAddress: { type: String, trim: true, default: null },
    /** Tentative training window, used by the Letter of Intent. */
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
  },
  { timestamps: true },
)

userSchema.index({ email: 1 }, { unique: true })
userSchema.index({ studentId: 1 }, { unique: true, sparse: true })

/** Never leak a password hash, even if someone forgets an explicit projection. */
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash
    delete ret.__v
    return ret
  },
})

const requirementSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    /** 'pre' = before deployment, 'post' = after OJT. */
    phase: { type: String, enum: ['pre', 'post'], default: 'pre' },
    order: { type: Number, default: 0 },
    /** Display name of the submitted scan, e.g. "medical-clearance.pdf". */
    file: { type: String, default: '' },
    /** The StoredFile holding the actual bytes, if one was uploaded. */
    fileId: { type: Schema.Types.ObjectId, ref: 'StoredFile', default: null },
    status: {
      type: String,
      enum: ['Verified', 'Pending Review', 'Rejected', 'Not Submitted'],
      default: 'Not Submitted',
    },
    remarks: { type: String, default: undefined },
    submittedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

/** One student cannot have two rows with the same requirement name in a phase. */
requirementSchema.index({ student: 1, phase: 1, name: 1 }, { unique: true })
requirementSchema.index({ student: 1, order: 1 })

/**
 * The bytes of an uploaded document.
 *
 * Kept in its own collection rather than as a Buffer field on Requirement so a
 * checklist read never has to drag megabytes of PDFs through the query, and so a
 * file can be replaced without rewriting the checklist row.
 *
 * Storing files in the database is a deliberate trade for this project: it needs
 * no bucket, no credentials and no extra service, and the free Atlas tier has
 * room for the handful of scans a class produces. It is not the right home for
 * large volumes — a real deployment would put these in object storage and keep
 * only the key here.
 */
const storedFileSchema = new Schema(
  {
    /** Owner, so a student can only read back their own uploads. */
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    /** Raw bytes. `select: false` keeps them out of every ordinary query. */
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
)

storedFileSchema.index({ student: 1, createdAt: -1 })

/**
 * A generated document, stored after issuance.
 *
 * The four institutional forms are produced from live records, but a letter that
 * has been issued must not silently change when a student later edits their
 * profile: what the host partner received has to stay what it was. The bytes are
 * therefore frozen here at issue time, along with the data that produced them, so
 * the record can be re-downloaded or audited later.
 */
const issuedDocumentSchema = new Schema(
  {
    /** Which template produced it. */
    kind: {
      type: String,
      enum: ['letter-of-intent', 'endorsement', 'moa', 'introduction'],
      required: true,
    },
    /** The student it concerns, for the two student-specific forms. */
    student: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    /** The host partner, for endorsement and MoA. */
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null },
    studentName: { type: String, required: true },
    companyName: { type: String, default: null },
    filename: { type: String, required: true },
    mimeType: { type: String, default: 'application/pdf' },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true, select: false },
    /** Who issued it and when — the audit trail for a legal document. */
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    issuedByName: { type: String, required: true },
  },
  { timestamps: true },
)

issuedDocumentSchema.index({ student: 1, kind: 1, createdAt: -1 })
issuedDocumentSchema.index({ company: 1, kind: 1, createdAt: -1 })

const certificateSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    studentName: { type: String, required: true },
    studentId: { type: String, required: true },
    company: { type: String, required: true },
    field: { type: String, required: true },
    completed: { type: String, required: true },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

/** Issuing a certificate twice for the same student is a bug, not a feature. */
certificateSchema.index({ student: 1 }, { unique: true })

const activitySchema = new Schema(
  {
    actor: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    target: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: true },
)

activitySchema.index({ createdAt: -1 })

export const Company = model('Company', companySchema)
export const User = model('User', userSchema)
export const IssuedDocument = mongoose.models.IssuedDocument || mongoose.model('IssuedDocument', issuedDocumentSchema)

export const StoredFile = mongoose.models.StoredFile || mongoose.model('StoredFile', storedFileSchema)

export const Requirement = model('Requirement', requirementSchema)
export const Certificate = model('Certificate', certificateSchema)
export const Activity = model('Activity', activitySchema)
