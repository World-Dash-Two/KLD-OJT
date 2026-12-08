import { useEffect, useState } from 'react'
import { Shell } from '../components/Shell'
import { api } from '../lib/api'
import type { Role } from '../types'
import { AdminDashboardPage } from './AdminDashboardPage'
import { AuditLogsPage } from './AuditLogsPage'
import { BatchGeneratorPage } from './BatchGeneratorPage'
import { DocumentsGeneratorPage } from '../components/DocumentsGeneratorPage'
import { CertificateGeneratorPage } from './CertificateGeneratorPage'
import { CompaniesAdminPage } from './CompaniesAdminPage'
import { DeploymentPage } from './DeploymentPage'
import { VerificationQueuePage } from './VerificationQueuePage'

/** Page indices must match the order of ADMIN_NAV. */
export const AdminPage = {
  Dashboard: 0,
  Companies: 1,
  VerificationQueue: 2,
  Deployment: 3,
  BatchGenerator: 4,
  InstitutionalDocuments: 5,
  CertificateGenerator: 6,
  AuditLogs: 7,
} as const

/**
 * Coordinator workspace.
 *
 * Every screen now reads from the API. Writes (approving a document, editing a
 * quota, issuing a certificate) go to the server and the screen reloads, so the
 * coordinator can no longer see a change that did not actually happen.
 */
export function AdminPortal({
  onChangeRole, onSignOut, user,
}: {
  onChangeRole: (role: Role) => void
  onSignOut: () => void | Promise<void>
  user: { name: string }
}) {
  const [activePage, setActivePage] = useState<number>(AdminPage.Dashboard)
  /**
   * The pending-review badge in the rail. Fetched here rather than in each page so
   * it stays correct whichever screen the coordinator is looking at.
   */
  const [pendingReviews, setPendingReviews] = useState<number | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    api.stats()
      .then(({ stats }) => {
        if (cancelled) return
        setPendingReviews(stats.find(entry => entry.key === 'pending')?.value)
      })
      .catch(() => { /* the badge is optional; the page itself reports errors */ })
    return () => { cancelled = true }
  }, [activePage])

  return <Shell
    role="admin"
    onChangeRole={onChangeRole}
    onSignOut={onSignOut}
    activePage={activePage}
    onChangePage={setActivePage}
    user={user}
    pendingReviews={pendingReviews}
  >
    {activePage === AdminPage.Dashboard && <AdminDashboardPage onNavigate={setActivePage}/>}
    {activePage === AdminPage.Companies && <CompaniesAdminPage/>}
    {activePage === AdminPage.VerificationQueue && <VerificationQueuePage/>}
    {activePage === AdminPage.Deployment && <DeploymentPage/>}
    {activePage === AdminPage.BatchGenerator && <BatchGeneratorPage/>}
    {activePage === AdminPage.InstitutionalDocuments && (
      <DocumentsGeneratorPage role="coordinator" canIssue/>
    )}
    {activePage === AdminPage.CertificateGenerator && <CertificateGeneratorPage/>}
    {activePage === AdminPage.AuditLogs && <AuditLogsPage/>}
  </Shell>
}
