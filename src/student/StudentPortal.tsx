import { useState } from 'react'
import { Shell } from '../components/Shell'
import type { DocumentRecord, Role } from '../types'
import { CompanySelectionPage } from './CompanySelectionPage'
import { DocumentsPage } from './DocumentsPage'
import { DocumentsGeneratorPage } from '../components/DocumentsGeneratorPage'
import { RequirementsPage } from './RequirementsPage'

/** Page indices must match the order of STUDENT_NAV. */
const StudentPage = {
  CompanySelection: 0,
  Documents: 1,
  OfficialDocuments: 2,
  Requirements: 3,
} as const

/**
 * Student workspace.
 *
 * The documents used to be lifted into App.tsx state and written to by the
 * coordinator. They now come from the API and are reloaded after any write that
 * could have changed them, so what the student sees is what the server holds.
 */
export function StudentPortal({
  onChangeRole, onSignOut, preDeploymentDocuments, postOjtDocuments,
  certificateIssued, onReload, student,
}: {
  onChangeRole: (role: Role) => void
  onSignOut: () => void | Promise<void>
  preDeploymentDocuments: DocumentRecord[]
  postOjtDocuments: DocumentRecord[]
  certificateIssued: boolean
  onReload: () => void | Promise<void>
  student: { name: string; studentId: string | null; completedHours: number; requiredHours: number }
}) {
  // Opens on the requirement checklist, matching the previous behaviour.
  const [activePage, setActivePage] = useState<number>(StudentPage.Requirements)

  return <Shell
    role="student"
    onChangeRole={onChangeRole}
    onSignOut={onSignOut}
    activePage={activePage}
    onChangePage={setActivePage}
    user={student}
  >
    {activePage === StudentPage.CompanySelection && <CompanySelectionPage onReload={onReload}/>}
    {activePage === StudentPage.Documents && <DocumentsPage certificateIssued={certificateIssued}/>}
    {activePage === StudentPage.OfficialDocuments && (
      <DocumentsGeneratorPage role="student" canIssue={false}/>
    )}
    {activePage === StudentPage.Requirements && (
      <RequirementsPage
        preDeploymentDocuments={preDeploymentDocuments}
        postOjtDocuments={postOjtDocuments}
        onReload={onReload}
      />
    )}
  </Shell>
}
