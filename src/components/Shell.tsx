import { useState, type ReactNode } from 'react'
import { ADMIN_NAV, STUDENT_NAV } from '../data/mockData'
import type { PortalRole, Role } from '../types'
import { Badge, Crest, Icon } from './primitives'
import { RoleSwitcher } from './RoleSwitcher'

const WORKSPACE_COPY: Record<PortalRole, {
  navLabel: string
  navAriaLabel: string
  crumbLabel: string
  avatarInitials: string
  profileName: string
  profileDetail: string
}> = {
  student: {
    navLabel: 'STUDENT WORKSPACE',
    navAriaLabel: 'Student workspace',
    crumbLabel: 'STUDENT DESK',
    avatarInitials: 'MS',
    profileName: 'Maria Clara Santos',
    profileDetail: '2024-00142',
  },
  admin: {
    navLabel: 'COORDINATOR WORKSPACE',
    navAriaLabel: 'Coordinator workspace',
    crumbLabel: 'COORDINATOR DESK',
    avatarInitials: 'MD',
    profileName: 'Mark Joven S. Dumas',
    profileDetail: 'OJT Coordinator',
  },
}

// NOTE(review): static demo copy — the bell is not wired to any endpoint, and
// the "2 new" badge never changes. Placement pill below is likewise hard-coded
// to Metro Dasmariñas Medical Center for every student.
const NOTIFICATIONS = [
  { tone: 'rose', title: 'Document action required', body: 'Your insurance policy scan was rejected. Review the coordinator remarks.', age: '12 minutes ago' },
  { tone: 'green', title: 'Medical clearance verified', body: 'Your submission was approved by the coordinator.', age: 'Yesterday' },
  { tone: 'amber', title: 'LOI is under review', body: 'Your document was added to the verification queue.', age: '2 days ago' },
]

/**
 * Application chrome shared by both portals: navigation rail (a horizontal rail
 * at >=801px, an off-canvas drawer below), breadcrumb, notification menu and
 * role switcher. Page bodies are passed as children.
 */
export function Shell({
  role, onChangeRole, onSignOut, activePage, onChangePage, user, pendingReviews, children,
}: {
  role: PortalRole
  onChangeRole: (role: Role) => void
  onSignOut: () => void | Promise<void>
  activePage: number
  onChangePage: (page: number) => void
  /** The signed-in account from the API. Overrides the hard-coded placeholder. */
  user?: { name: string; studentId?: string | null }
  /** Live count for the verification-queue badge, from /api/stats. */
  pendingReviews?: number
  children: ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const navItems = role === 'student' ? STUDENT_NAV : ADMIN_NAV

  /**
   * The badge on the verification-queue tab. It used to be `count: 48` in the nav
   * constant, which is why the coordinator's rail showed 46 next to an empty
   * queue. Only this one item ever has a badge; the number comes from the API and
   * is refreshed by the portal.
   */
  const navBadge = (label: string): number | undefined =>
    label === 'Verification Queue' ? pendingReviews : undefined
  const copy = WORKSPACE_COPY[role]

  /** Initials from the account name, e.g. "Maria Clara Santos" -> "MS". */
  const initials = user?.name
    ? user.name.trim().split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase()
    : copy.avatarInitials
  const profileName = user?.name ?? copy.profileName
  const profileDetail = (user?.studentId ?? null) || copy.profileDetail
  const activeItem = navItems[activePage]

  const goToPage = (page: number) => {
    onChangePage(page)
    setDrawerOpen(false)
  }

  return <div className="app-shell bg-[#f3f0e8] selection:bg-amber-200">
    <aside className={drawerOpen ? 'sidebar open' : 'sidebar'}>
      <div className="sidebar-brand">
        <Crest/>
        <div><b>KLD</b><span>Intern Portal</span></div>
        <button className="mobile-close" onClick={() => setDrawerOpen(false)} aria-label="Close navigation"><Icon name="x"/></button>
      </div>
      <div className="nav-label">{copy.navLabel}</div>
      <nav aria-label={copy.navAriaLabel}>
        {navItems.map((item, index) =>
          <button
            key={item.label}
            className={activePage === index ? 'active' : ''}
            onClick={() => goToPage(index)}
            aria-current={activePage === index ? 'page' : undefined}
          >
            <Icon name={item.icon}/>
            <span className="nav-text">
              <span className="nav-label-text">{item.label}</span>
              {navBadge(item.label) !== undefined && <i>{navBadge(item.label)}</i>}
            </span>
          </button>,
        )}
      </nav>
      <div className="sidebar-help"><Icon name="shield"/><div><b>Need assistance?</b><span>Contact Student Industry Relations</span></div></div>
      {/* The real signed-in account, falling back to the placeholder only when
          a caller did not pass one (which no portal does any more). */}
      <div className="sidebar-profile">
        <div className="avatar">{initials}</div>
        <div><b>{profileName}</b><span>{profileDetail}</span></div>
        <button
          className="icon-button signout-button"
          onClick={() => void onSignOut()}
          aria-label="Sign out"
          title="Sign out"
        ><Icon name="arrow" size={15}/></button>
      </div>
    </aside>

    {drawerOpen && <div className="backdrop" onClick={() => setDrawerOpen(false)}/>}

    <main className="main">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}><Icon name="menu"/></button>
        <div className="crumb"><span>{copy.crumbLabel}</span><i/><b>{activeItem.label}</b></div>
        <div className="header-right">
          {role === 'student' && <div className="placement-pill"><Icon name="building" size={14}/><span>Placed: <b>Metro Dasmariñas Medical Center</b></span><i/>400 Hrs</div>}
          <div className="notification-wrap">
            <button className="bell" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Open notifications"><Icon name="bell"/><i/></button>
            {notificationsOpen && <div className="notification-menu">
              <div className="notification-menu-head"><b>Notifications</b><Badge tone="rose">2 new</Badge></div>
              {NOTIFICATIONS.map((notification, index) =>
                <button
                  key={notification.title}
                  onClick={index === 0
                    ? () => { onChangePage(2); setNotificationsOpen(false) }
                    : undefined}
                >
                  <span className={`notification-dot ${notification.tone}`}/>
                  <div><b>{notification.title}</b><p>{notification.body}</p><small>{notification.age}</small></div>
                </button>,
              )}
            </div>}
          </div>
          <RoleSwitcher role={role} onChangeRole={onChangeRole}/>
        </div>
      </header>
      <div className="content">{children}</div>
    </main>
  </div>
}
