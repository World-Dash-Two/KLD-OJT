import type {
  ActivityRow, CertificateStudent, Company, CompanyTableRow, DocumentRecord,
  InternRow, NavItem, ReviewQueueRow,
} from '../types'

/**
 * Fixed constants shared by the two desks, kept here after the backend landed:
 * the navigation definitions (STUDENT_NAV / ADMIN_NAV), the Letter of Intent
 * defaults, the office's template list and the quick-rejection chips.
 *
 * The backend now owns every *record* (companies, requirements, students,
 * certificates, activity) via server/. The remaining exports below this line
 * (CURRENT_STUDENT, INITIAL_*, REVIEW_QUEUE, INTERNS, ACTIVITY_LOG, ...) are
 * kept only for reference and are no longer imported by any screen; most of
 * them are still wired to the hard-coded Maria Clara Santos persona.
 * NOTE(review): dead exports here are candidates for deletion, not reuse.
 */

/** Total practicum hours required by the BS Psychology program. */
export const REQUIRED_PRACTICUM_HOURS = 400

export const STUDENT_NAV: NavItem[] = [
  { label: 'Company & Slots', icon: 'building' },
  { label: 'Documents & LOI', icon: 'file' },
  // The four institutional forms, rendered from this student's own record.
  { label: 'Official Documents', icon: 'file' },
  { label: 'Requirements', icon: 'upload' },
]

export const ADMIN_NAV: NavItem[] = [
  { label: 'Overview', icon: 'grid' },
  { label: 'Companies & Slots', icon: 'building' },
  // No hard-coded `count`: the coordinator portal passes the real pending total
  // from /api/stats, so the badge can no longer show a number nothing backs.
  { label: 'Verification Queue', icon: 'check' },
  { label: 'Deployment Tracker', icon: 'users' },
  { label: 'Batch Generator', icon: 'file' },
  // KLD's own forms: Letter of Intent, Endorsement, MoA, Introduction.
  { label: 'Institutional Documents', icon: 'file' },
  { label: 'Certificates', icon: 'shield' },
  { label: 'Audit Logs', icon: 'activity' },
]

/** The signed-in student used by every student-facing screen. */
export const CURRENT_STUDENT: CertificateStudent = {
  name: 'Maria Clara Santos',
  id: '2024-00142',
  company: 'Metro Dasmariñas Medical Center',
  field: 'Clinical Support',
  completed: 'May 20, 2025',
}

export const INITIAL_COMPANIES: Company[] = [
  { name: 'Metro Dasmariñas Medical Center', location: 'Salitran II, Dasmariñas City', field: 'Clinical Support', remaining: 4, total: 10 },
  { name: 'De La Salle University – Dasmariñas', location: 'Bagong Bayan, Dasmariñas City', field: 'Guidance & Counseling', remaining: 3, total: 6 },
  { name: 'Cavite Provincial HR Office', location: 'Trece Martires City, Cavite', field: 'Human Resources', remaining: 7, total: 12 },
  { name: 'Unilever Philippines, Inc.', location: 'General Trias, Cavite', field: 'Industrial Psychology', remaining: 0, total: 8 },
  { name: 'Wellness First Psychological Services', location: 'Imus City, Cavite', field: 'Clinical Support', remaining: 2, total: 5 },
  { name: 'St. Dominic College of Asia', location: 'Bacoor City, Cavite', field: 'Guidance & Counseling', remaining: 5, total: 8 },
]

export const INITIAL_PRE_DEPLOYMENT_DOCUMENTS: DocumentRecord[] = [
  { name: 'Medical Clearance / Health Certificate', file: 'medical-clearance.pdf', status: 'Verified' },
  { name: "Parent's / Guardian's Consent Form (Signed)", file: 'parent-consent.pdf', status: 'Verified' },
  { name: 'Application / Registration Form', file: 'registration-form.pdf', status: 'Verified' },
  {
    name: 'Student Insurance Policy / Official Receipt',
    file: 'insurance-policy-scan.pdf',
    status: 'Rejected',
    remarks: 'Uploaded image is blurred and cut off at the bottom signature line. Please upload a clearer, full-page scan.',
  },
  { name: 'Curriculum Vitae (CV) / Resume', file: 'maria-santos-cv.pdf', status: 'Verified' },
  { name: 'Signed KLD Memorandum of Agreement (MOA)', file: 'signed-moa.pdf', status: 'Verified' },
  { name: 'Signed Letter of Intent (LOI)', file: 'signed-loi.pdf', status: 'Pending Review' },
  { name: 'Signed Endorsement Copy', file: '', status: 'Not Submitted' },
]

export const INITIAL_POST_OJT_DOCUMENTS: DocumentRecord[] = [
  { name: 'Daily Time Record (DTR) / Time Logs (400 Hours)', file: 'maria-santos-dtr-400hrs.pdf', status: 'Verified' },
  { name: 'Internship Narrative Report / Portfolio', file: 'ojt-narrative-portfolio.pdf', status: 'Verified' },
  { name: 'Signed Official Evaluation Sheet from Industry Supervisor', file: 'supervisor-evaluation-signed.pdf', status: 'Verified' },
]

export const COMPANIES_TABLE: CompanyTableRow[] = [
  { company: 'Metro Dasmariñas Medical Center', address: 'Salitran II, Dasmariñas', contactPerson: 'Dr. E. Villanueva', field: 'Clinical Support', quota: 10, occupied: 6, available: 4, status: 'Active' },
  { company: 'De La Salle University – Dasmariñas', address: 'Bagong Bayan, Dasmariñas', contactPerson: 'Ms. Ana P. Lopez', field: 'Guidance & Counseling', quota: 6, occupied: 3, available: 3, status: 'Active' },
  { company: 'Cavite Provincial HR Office', address: 'Trece Martires City', contactPerson: 'Mr. Ramon S. Diaz', field: 'Human Resources', quota: 12, occupied: 5, available: 7, status: 'Active' },
  { company: 'Unilever Philippines, Inc.', address: 'General Trias, Cavite', contactPerson: 'Ms. Karen Lim', field: 'Industrial Psychology', quota: 8, occupied: 8, available: 0, status: 'Full' },
  { company: 'Wellness First Psychological Services', address: 'Imus City, Cavite', contactPerson: 'Dr. M. Garcia', field: 'Clinical Support', quota: 5, occupied: 3, available: 2, status: 'Active' },
]

export const REVIEW_QUEUE: ReviewQueueRow[] = [
  { id: 'sample-1',  studentName: 'Maria Clara Santos', studentId: '2024-00142', document: 'Signed Letter of Intent', submittedAt: 'May 24, 2025 · 9:42 AM', status: 'Pending' },
  { id: 'sample-2',  studentName: 'John Paulo Reyes', studentId: '2024-00218', document: 'Medical Clearance', submittedAt: 'May 24, 2025 · 9:18 AM', status: 'Pending' },
  { id: 'sample-3',  studentName: 'Alyssa Mae Bautista', studentId: '2024-00089', document: 'Student Insurance Policy', submittedAt: 'May 24, 2025 · 8:51 AM', status: 'Pending' },
  { id: 'sample-4',  studentName: 'Jerome D. Mendoza', studentId: '2024-00310', document: 'Signed KLD MOA', submittedAt: 'May 23, 2025 · 4:36 PM', status: 'Verified' },
  { id: 'sample-5',  studentName: 'Christine Joy Lim', studentId: '2024-00176', document: 'Parent Consent Form', submittedAt: 'May 23, 2025 · 3:20 PM', status: 'Rejected' },
]

export const INTERNS: InternRow[] = [
  { name: 'Maria Clara Santos', email: 'maria.santos@kld.edu.ph', company: 'Metro Dasmariñas Medical Center', field: 'Clinical Support', verifiedRequirements: 6, requiredRequirements: 8, completedHours: 0, requiredHours: REQUIRED_PRACTICUM_HOURS },
  { name: 'Jerome D. Mendoza', email: 'jerome.mendoza@kld.edu.ph', company: 'Metro Dasmariñas Medical Center', field: 'Clinical Support', verifiedRequirements: 8, requiredRequirements: 8, completedHours: 126, requiredHours: REQUIRED_PRACTICUM_HOURS },
  { name: 'Alyssa Mae Bautista', email: 'alyssa.bautista@kld.edu.ph', company: 'Cavite Provincial HR Office', field: 'Human Resources', verifiedRequirements: 7, requiredRequirements: 8, completedHours: 0, requiredHours: REQUIRED_PRACTICUM_HOURS },
  { name: 'John Paulo Reyes', email: 'john.reyes@kld.edu.ph', company: 'DLSU – Dasmariñas', field: 'Guidance & Counseling', verifiedRequirements: 8, requiredRequirements: 8, completedHours: 310, requiredHours: REQUIRED_PRACTICUM_HOURS },
  { name: 'Christine Joy Lim', email: 'christine.lim@kld.edu.ph', company: 'Unilever Philippines, Inc.', field: 'Industrial Psychology', verifiedRequirements: 8, requiredRequirements: 8, completedHours: 400, requiredHours: REQUIRED_PRACTICUM_HOURS },
]

/** Interns whose post-OJT deliverables are complete, so a certificate is permitted. */
export const CERTIFICATE_ELIGIBLE_STUDENTS: CertificateStudent[] = [
  CURRENT_STUDENT,
  { name: 'Christine Joy Lim', id: '2024-00176', company: 'Unilever Philippines, Inc.', field: 'Industrial Psychology', completed: 'May 18, 2025' },
  { name: 'Jerome D. Mendoza', id: '2024-00310', company: 'Metro Dasmariñas Medical Center', field: 'Clinical Support', completed: 'May 22, 2025' },
]

export const ACTIVITY_LOG: ActivityRow[] = [
  { timestamp: 'May 24, 2025 · 10:12', actor: 'Coordinator · m.dumas@kld.edu.ph', action: 'DOC_VERIFIED', target: 'Maria Santos / Medical Clearance', ipAddress: '10.10.4.21' },
  { timestamp: 'May 24, 2025 · 09:44', actor: 'Student · maria.santos@kld.edu.ph', action: 'DOC_UPLOADED', target: 'Signed Letter of Intent', ipAddress: '10.10.8.42' },
  { timestamp: 'May 24, 2025 · 08:30', actor: 'Coordinator · m.dumas@kld.edu.ph', action: 'BATCH_ENDORSEMENT_GENERATED', target: 'Metro DMC / Batch 06', ipAddress: '10.10.4.21' },
  { timestamp: 'May 23, 2025 · 16:50', actor: 'Student · jerome.mendoza@kld.edu.ph', action: 'SLOT_RESERVED', target: 'Metro DMC / Slot 06', ipAddress: '10.10.9.16' },
  { timestamp: 'May 23, 2025 · 15:22', actor: 'Coordinator · m.dumas@kld.edu.ph', action: 'COC_ISSUED', target: 'Christine Joy Lim', ipAddress: '10.10.4.21' },
]

/** Row injected at the top of the audit table once Maria Clara Santos' certificate is issued. */
export const CERTIFICATE_ISSUED_ACTIVITY: ActivityRow = {
  timestamp: 'May 24, 2025 · 11:06',
  actor: 'Coordinator · m.dumas@kld.edu.ph',
  action: 'COC_ISSUED',
  target: 'Maria Clara Santos / COC-2025-0142',
  ipAddress: '10.10.4.21',
}

/** Values pre-filled in the Letter of Intent builder. */
export const INITIAL_LETTER_FIELDS = {
  recipient: 'Dr. Elena R. Villanueva',
  position: 'Chief Human Resources Officer',
  company: 'Metro Dasmariñas Medical Center',
  address: 'Salitran II, Dasmariñas City, Cavite',
  date: 'June 16, 2025',
  body: 'I am writing to express my intent to complete my 400-hour practicum at your esteemed institution. I am eager to apply my academic training in Psychology and contribute meaningfully to your organization.',
}

export type LetterFields = typeof INITIAL_LETTER_FIELDS

export const OFFICIAL_TEMPLATES = [
  { name: 'KLD Memorandum of Agreement', description: 'MOA • Official institutional template', length: '8 pages' },
  { name: "Parent's / Guardian's Consent Waiver", description: 'WAIVER • Student consent form', length: '2 pages' },
]

export const QUICK_REJECTION_REMARKS = [
  'Upload clearer image / blurry scan',
  'Incomplete or cut-off document',
  'Missing required signature',
  'Wrong document uploaded',
]

export const PLACEMENT_BY_FIELD = [
  { field: 'Clinical Support', count: 146, share: 35 },
  { field: 'Human Resources', count: 112, share: 27 },
  { field: 'Guidance & Counseling', count: 94, share: 23 },
  { field: 'Industrial Psychology', count: 60, share: 15 },
]
