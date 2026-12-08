import 'dotenv/config'
import { pathToFileURL } from 'node:url'
import { connect, disconnect } from './db.js'
import { hashPassword } from './auth.js'
import { PRE_DEPLOYMENT, POST_OJT, checklistRowsFor } from './checklist.js'
import { buildSamplePdf } from './sample-file.js'
import { Activity, Certificate, Company, Requirement, StoredFile, User } from './models.js'

/**
 * Seeds the database with the same data the prototype shipped with, so the UI
 * looks identical after the migration. Safe to re-run: every collection is
 * cleared first, which is why it refuses to run against production.
 */

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
  console.error('Refusing to seed a production database. Set ALLOW_PROD_SEED=true to override.')
  process.exit(1)
}

const COMPANIES = [
  { name: 'Metro Dasmariñas Medical Center', address: 'Salitran II, Dasmariñas, Cavite', contactPerson: 'Dr. Elena R. Villanueva', officerName: 'Dr. Elena R. Villanueva', officerPosition: 'Chief Human Resources Officer', field: 'Clinical Support', quota: 10, occupied: 6 },
  { name: 'De La Salle University – Dasmariñas', address: 'Bagong Bayan, Dasmariñas, Cavite', contactPerson: 'Ms. Ana P. Lopez', officerName: 'Ms. Ana P. Lopez', officerPosition: 'Director, Human Resources', field: 'Guidance & Counseling', quota: 6, occupied: 3 },
  { name: 'Cavite Provincial HR Office', address: 'Trece Martires City, Cavite', contactPerson: 'Mr. Ramon S. Diaz', officerName: 'Mr. Ramon S. Diaz', officerPosition: 'Provincial Human Resources Officer', field: 'Human Resources', quota: 12, occupied: 5 },
  { name: 'Unilever Philippines, Inc.', address: 'General Trias, Cavite', contactPerson: 'Ms. Karen Lim', officerName: 'Ms. Karen Lim', officerPosition: 'People Experience Lead', field: 'Industrial Psychology', quota: 8, occupied: 8 },
  { name: 'Wellness First Psychological Services', address: 'Imus City, Cavite', contactPerson: 'Dr. Miguel A. Garcia', officerName: 'Dr. Miguel A. Garcia', officerPosition: 'Clinical Director', field: 'Clinical Support', quota: 5, occupied: 3 },
]

export async function seedDatabase({ quiet = false } = {}) {
  const say = quiet ? () => {} : (...args) => console.log(...args)
  say('Connected. Clearing existing collections…')

  // NOTE(review): StoredFile is NOT cleared — re-seeding orphans every old blob.
  // Worse, all non-seed "document.pdf" rows share ONE StoredFile, so when a
  // student re-uploads, the upload route deletes that shared blob and breaks the
  // other students' downloads. Seeding should clear StoredFile too and give each
  // row its own file.
  await Promise.all([
    Activity.deleteMany({}),
    Certificate.deleteMany({}),
    Requirement.deleteMany({}),
    User.deleteMany({}),
    Company.deleteMany({}),
  ])

  const companies = await Company.create(COMPANIES)
  say(`Created ${companies.length} companies`)

  const studentPassword = process.env.SEED_STUDENT_PASSWORD ?? 'Student#2025'
  const coordinatorPassword = process.env.SEED_COORDINATOR_PASSWORD ?? 'Coordinator#2025'

  const medicalCenter = companies.find(c => c.name.startsWith('Metro Dasmariñas'))

  const student = await User.create({
    name: 'Maria Clara Santos',
    email: process.env.SEED_STUDENT_EMAIL ?? 'maria.santos@kld.edu.ph',
    studentId: '2024-00142',
    passwordHash: await hashPassword(studentPassword),
    role: 'student',
    company: medicalCenter._id,
    field: medicalCenter.field,
    completedHours: 320,
    requiredHours: 400,
    completedOn: 'May 20, 2025',
    // The generated letters print these verbatim, so the seed has to carry them.
    program: 'Bachelor of Science in Psychology',
    yearLevel: '4th Year',
    section: 'PSY 4-A',
    contactNumber: '0917 482 5531',
    homeAddress: 'Brgy. San Roque, City of Dasmariñas, Cavite',
    startDate: new Date('2026-01-12'),
    endDate: new Date('2026-04-24'),
  })

  const coordinator = await User.create({
    // NOTE(review): seed coordinator is 'Mark Joven S. Dela Cruz' while every generated PDF and certificate signs 'MARK JOVEN S. DUMAS' — pick one identity.
    name: 'Mark Joven S. Dela Cruz',
    email: process.env.SEED_COORDINATOR_EMAIL ?? 'coordinator@kld.edu.ph',
    passwordHash: await hashPassword(coordinatorPassword),
    role: 'coordinator',
  })

  say(`Created student ${student.email} and coordinator ${coordinator.email}`)

  // A few extra students so the deployment tracker and stats are not empty.
  const extras = []
  const roster = [
    { name: 'Juan Miguel Reyes', email: 'juan.reyes@kld.edu.ph', studentId: '2024-00143', hours: 400, section: 'PSY 4-A' },
    { name: 'Andrea Lyn Cruz', email: 'andrea.cruz@kld.edu.ph', studentId: '2024-00144', hours: 400, section: 'PSY 4-B' },
    { name: 'Kyle Adrian Mercado', email: 'kyle.mercado@kld.edu.ph', studentId: '2024-00145', hours: 210, section: 'PSY 4-A' },
    { name: 'Bea Camille Dizon', email: 'bea.dizon@kld.edu.ph', studentId: '2024-00146', hours: 388, section: 'PSY 4-B' },
  ]
  for (const [index, person] of roster.entries()) {
    const company = companies[(index + 1) % companies.length]
    extras.push(await User.create({
      name: person.name,
      email: person.email,
      studentId: person.studentId,
      passwordHash: student.passwordHash,
      role: 'student',
      company: company._id,
      field: company.field,
      completedHours: person.hours,
      requiredHours: 400,
      completedOn: person.hours >= 400 ? 'May 24, 2025' : null,
      program: 'Bachelor of Science in Psychology',
      yearLevel: '4th Year',
      section: person.section,
      contactNumber: '0917 000 0000',
      homeAddress: 'City of Dasmariñas, Cavite',
      startDate: new Date('2026-01-12'),
      endDate: new Date('2026-04-24'),
    }))
  }

  // Maria keeps the same partial progress the prototype showed: some verified,
  // one rejected with a remark, one still pending.
  const preRows = PRE_DEPLOYMENT.map((name, index) => {
    const verified = index < 3
    const rejected = index === 3
    return {
      student: student._id,
      name,
      phase: 'pre',
      order: index,
      file: verified || rejected ? name.replace(/[^\w]+/g, '_') + '.pdf' : '',
      status: verified ? 'Verified' : rejected ? 'Rejected' : 'Not Submitted',
      remarks: rejected ? 'The receipt is blurry. Please upload a clear scan.' : undefined,
      submittedAt: verified || rejected ? new Date() : null,
      reviewedBy: verified || rejected ? coordinator._id : null,
      reviewedAt: verified || rejected ? new Date() : null,
    }
  })
  const postRows = POST_OJT.map((name, index) => ({
    student: student._id,
    name,
    phase: 'post',
    order: index,
  }))

  const allRequirementRows = [...preRows, ...postRows]

  // Extra students get a full checklist, with a couple left pending so the
  // coordinator's queue has real work in it.
  for (const [index, extra] of extras.entries()) {
    for (const [rowIndex, name] of PRE_DEPLOYMENT.entries()) {
      const pending = index < 2 && rowIndex < 2
      allRequirementRows.push({
        student: extra._id,
        name,
        phase: 'pre',
        order: rowIndex,
        file: pending ? name.replace(/[^\w]+/g, '_') + '.pdf' : 'document.pdf',
        status: pending ? 'Pending Review' : 'Verified',
        submittedAt: pending ? new Date() : null,
      })
    }
    for (const [rowIndex, name] of POST_OJT.entries()) {
      allRequirementRows.push({
        student: extra._id,
        name,
        phase: 'post',
        order: rowIndex,
      })
    }
  }

  const requirements = await Requirement.create(allRequirementRows)
  say(`Created ${requirements.length} requirement rows`)

  /**
   * Give every seeded row that claims a filename an actual PDF to point at.
   *
   * Without this the demo showed clickable file names that downloaded nothing and
   * a review dialog that said "no file has been uploaded" while the queue said the
   * document was waiting to be reviewed. The file is generated, not stored twice:
   * one buffer per distinct document name, reshared between students.
   */
  const claimed = requirements.filter(row => row.file)
  const byName = new Map()
  for (const row of claimed) {
    if (!byName.has(row.file)) {
      byName.set(
        row.file,
        await StoredFile.create({
          student: row.student,
          filename: row.file,
          mimeType: 'application/pdf',
          size: 0,
          data: buildSamplePdf(row.name.replace(/\.pdf$/, '').replace(/_/g, ' ')),
        }),
      )
    }
    const stored = byName.get(row.file)
    // `size` is recorded from the real buffer so the download headers are right.
    if (stored.size === 0) {
      stored.size = stored.data.length
      await stored.save()
    }
    row.fileId = stored._id
    await row.save()
  }
  if (claimed.length) say(`Attached sample PDFs to ${claimed.length} submitted rows`)

  await Activity.create({
    actor: coordinator.name,
    actorId: coordinator._id,
    action: 'Seeded the database',
    target: `${companies.length} companies, ${extras.length + 1} students`,
    ipAddress: '127.0.0.1',
  })

  say('\nSeed complete. Sign in with:')
  say(`  student:     ${student.email} / ${studentPassword}`)
  say(`  coordinator: ${coordinator.email} / ${coordinatorPassword}`)
  say('\nChange these passwords before showing the app to anyone.')

  return { studentEmail: student.email, studentPassword, coordinatorEmail: coordinator.email, coordinatorPassword }
}

/**
 * Only run automatically when this file is executed directly (`npm run seed`),
 * not when the server imports it to seed an empty in-memory database.
 *
 * Compared as resolved file URLs. The earlier check compared `import.meta.url`
 * against the tail of `process.argv[1]`, which works on macOS and Linux but
 * never matches on Windows: `argv[1]` is a backslash path while `import.meta.url`
 * is a file:// URL. The script then exited successfully having done nothing and
 * printed nothing, which looked exactly like a completed seed.
 */
const invokedDirectly =
  !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (invokedDirectly) {
  connect()
    .then(() => seedDatabase())
    .then(() => disconnect())
    .catch(async error => {
      console.error('Seed failed:', error)
      await disconnect().catch(() => {})
      process.exit(1)
    })
}
