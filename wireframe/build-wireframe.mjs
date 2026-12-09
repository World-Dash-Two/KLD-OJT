/**
 * Builds a Figma-importable wireframe of the KLD Intern Portal.
 *
 * Output is a JSON document of positioned, named layers — one frame per screen,
 * 1440x900 — so the file is editable in Figma rather than a flat picture.
 *
 * Every number here is read from the running application, not invented:
 *
 *   layout    src/index.css  — the horizontal 86px rail with its 4px gold rule,
 *                             54px breadcrumb bar, 1440px content column,
 *                             page headings with a vertical "KLD / OJT" rule,
 *                             and the centred login card over the campus photo.
 *   nav       src/data/mockData.ts   (ADMIN_NAV / STUDENT_NAV)
 *   copy      src/components/Shell.tsx, src/portals/LoginPage.tsx,
 *             src/admin/*.tsx, src/student/*.tsx, src/components/DocumentsGeneratorPage.tsx
 *   records   server/src/seed.js, server/src/checklist.js,
 *             server/src/routes/activity.js, server/src/documents/templates.js
 *
 * The layout deliberately follows the *overriding* layer of index.css: the app
 * was recomposed into a horizontal "campus registry" rail and record boards, so
 * a wireframe drawn from the older left-sidebar rules would show a product that
 * does not exist.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'kld-wireframe.fig.json')

// ---------------------------------------------------------------- design tokens
const T = {
  paper: '#F3F0E8',      // .app-shell background
  card: '#FBFAF6',       // .panel / .kpi-card
  cardLine: '#D3D0C5',   // .panel border
  rail: '#123C2B',       // .sidebar
  railLine: '#C79B36',   // .sidebar border-bottom
  cream: '#F0E6C9',      // active nav pill
  creamText: '#173B2C',
  railText: '#ABC0B4',
  gold: '#C9A142',
  goldSoft: '#D7B45F',   // .btn-primary paper shadow
  headBg: '#E9E6DC',     // .filterbar, .table-wrap th
  barBg: '#E5E0D4',      // .topbar
  ink: '#17241D',
  ink2: '#17372A',       // page heading h1
  body: '#27352E',
  muted: '#55605A',
  faint: '#8A9089',
  rule: '#D6D2C6',
  green: '#174D36',      // .btn-primary / .kpi-card top border
  green2: '#1B6545',
  amber: '#B17C18',
  amberBg: '#FFFBEB',
  amberLine: '#FDE68A',
  rose: '#C43D4D',
  roseBg: '#FFF1F2',
  roseLine: '#FECDD3',
  slateBg: '#EEF0EA',
  slateLine: '#D5D8CE',
  okBg: '#EDF4EE',
  okLine: '#BBD9C4',
  okInk: '#1B6545',
  blueBg: '#EEF3FA',
  blueInk: '#26497D',
  blueLine: '#C6D6EE',
}

const W = 1440
const RAIL = 86           // top navigation rail height
const BAR = 54            // breadcrumb bar height
const CONTENT_X = 40
const CONTENT_W = W - CONTENT_X * 2   // 1360, inside .content max-width 1440
const HEAD_Y = RAIL + BAR // 140

// ---------------------------------------------------------------- layer helpers
const hex = h => ({
  r: parseInt(h.slice(1, 3), 16) / 255,
  g: parseInt(h.slice(3, 5), 16) / 255,
  b: parseInt(h.slice(5, 7), 16) / 255,
  a: 1,
})

const fillOf = (color, opacity) => (color
  ? [{ type: 'SOLID', color: hex(color), opacity: opacity ?? 1 }]
  : [])

/** A filled rectangle with a name, so Figma's layer list stays readable. */
const rect = (name, x, y, w, h, fill, radius = 0, stroke = null, opacity) => ({
  type: 'RECTANGLE',
  name,
  x, y, width: w, height: h,
  cornerRadius: radius,
  fills: fillOf(fill, opacity),
  ...(stroke ? { strokes: [{ type: 'SOLID', color: hex(stroke) }], strokeWeight: 1 } : {}),
})

/** A text layer. `w` sets the box width; Figma wraps inside it. */
const text = (name, x, y, content, size = 13, weight = 400, color = T.body, w = null, align = 'LEFT') => ({
  type: 'TEXT',
  name,
  x, y,
  ...(w ? { width: w } : {}),
  text: {
    characters: content,
    fontSize: size,
    fontWeight: weight,
    fill: hex(color),
    align,
  },
})

/** Groups children into a named frame at an absolute position. */
const frame = (name, x, y, w, h, children, opts = {}) => ({
  type: 'FRAME',
  name,
  x, y, width: w, height: h,
  fills: fillOf(opts.fill),
  cornerRadius: opts.radius ?? 0,
  ...(opts.stroke ? { strokes: [{ type: 'SOLID', color: hex(opts.stroke) }], strokeWeight: 1 } : {}),
  children: children.map(c => ({ ...c, x: c.x - x, y: c.y - y })),
})

// ---------------------------------------------------------------- primitives
/** The gold-bordered shield crest used in the rail and on document scans. */
const crest = (x, y, s = 1) =>
  frame('crest', x, y, 35 * s, 40 * s, [
    rect('crest field', x, y, 35 * s, 40 * s, '#F5EDD1', 1, '#C9A142'),
    text('crest KLD', x + 8 * s, y + 10 * s, 'KLD', 9 * s, 800, '#0F5132'),
    text('crest est', x + 10 * s, y + 23 * s, '2005', 6.5 * s, 700, '#0F5132'),
  ])

/** Paper-shadowed card: the `.panel` / `.kpi-card` treatment. */
const card = (name, x, y, w, h, kid = [], topRule = null) => [
  rect(`${name} shadow`, x + 3, y + 3, w, h, '#263C30', 2, null, 0.06),
  rect(name, x, y, w, h, T.card, 2, T.cardLine),
  ...(topRule ? [rect(`${name} top rule`, x, y, w, 3, topRule)] : []),
  ...kid,
]

/** A small uppercase chip, e.g. a status badge. */
const badge = (name, x, y, label, fg, bg, line, w = null) => {
  if (label && typeof label === 'object') ({ label, fg, bg, line, w = null } = label)
  const width = w ?? Math.max(58, label.length * 6.6 + 20)
  return [
    rect(name, x, y, width, 22, bg, 2, line),
    text(`${name} label`, x + 8, y + 5, label.toUpperCase(), 9.5, 800, fg),
  ]
}

/** The vertical "KLD / OJT" rule and the serif title block of a page. */
function pageHeading({ number = 'KLD / OJT', eyebrow = null, title, sub, y = HEAD_Y + 34, action = null }) {
  const kids = [
    text('page number', CONTENT_X + 20, y + 10, number, 10, 800, '#9B9B91', 60, 'RIGHT'),
    rect('page number rule', CONTENT_X + 95, y + 4, 1, 82, '#B8B5AA'),
    eyebrow ? text('eyebrow', CONTENT_X + 113, y, eyebrow, 10, 800, '#9B6B14') : null,
    text('page title', CONTENT_X + 113, y + (eyebrow ? 20 : 8), title, 34, 700, T.ink2),
    text('page subtitle', CONTENT_X + 113, y + (eyebrow ? 68 : 54), sub, 12, 400, T.muted),
    ...(action ?? []),
    rect('heading rule', CONTENT_X, y + 92, CONTENT_W, 1, T.rule),
    rect('heading accent', CONTENT_X, y + 92, 62, 3, '#C99C35'),
  ].filter(Boolean)
  return kids
}

const ADMIN_NAV = ['Overview', 'Companies & Slots', 'Verification Queue', 'Deployment Tracker', 'Batch Generator', 'Institutional Documents', 'Certificates', 'Audit Logs']
const STUDENT_NAV = ['Company & Slots', 'Documents & LOI', 'Official Documents', 'Requirements']

/**
 * The horizontal navigation rail: dark green bar, full width, gold bottom rule,
 * brand block on the left, evenly-spread tabs, profile on the right. The active
 * tab carries a gold underline and a lighter ground.
 */
function navRail(role, activeLabel, pendingCount = 2) {
  const nav = role === 'student' ? STUDENT_NAV : ADMIN_NAV
  const kids = [
    crest(21, 23),
    text('brand name', 68, 24, 'KLD', 22, 700, '#FFFFFF'),
    text('brand sub', 68, 50, 'INTERN PORTAL', 9.5, 700, '#9DB6A8'),
    rect('brand rule', 168, 0, 1, RAIL, '#2E5744'),
  ]

  // Tabs share the space between the brand and the profile, flex:1 each.
  const NAV_SHORT = {
    'Overview': 'OVERVIEW',
    'Companies & Slots': 'COMPANIES',
    'Verification Queue': 'VERIFICATION',
    'Deployment Tracker': 'DEPLOYMENT',
    'Batch Generator': 'BATCH GEN',
    'Institutional Documents': 'DOCUMENTS',
    'Certificates': 'CERTIFICATES',
    'Audit Logs': 'AUDIT LOGS',
    'Documents & LOI': 'DOCS & LOI',
    'Official Documents': 'OFFICIAL DOCS',
    'Requirements': 'REQUIREMENTS',
  }
  const navX = 180
  const navW = W - navX - 200
  const tabW = navW / nav.length
  nav.forEach((label, i) => {
    const x = navX + i * tabW
    const active = label === activeLabel
    if (active) kids.push(rect(`tab ground ${label}`, x, 8, tabW, RAIL - 16, '#F0E6C9', 2, null, 0.1))
    kids.push(rect(`tab icon ${label}`, x + tabW / 2 - 7, 20, 14, 14, active ? '#F1D58B' : '#7E9C8C', 2))
    kids.push(text(`tab label ${label}`, x + 4, 44, NAV_SHORT[label] ?? label.toUpperCase(), 9.5, 700, active ? '#F1D58B' : T.railText, tabW - 8, 'CENTER'))
    if (label === 'Verification Queue' && pendingCount) {
      kids.push(rect('queue badge', x + tabW / 2 + 6, 16, 20, 15, '#D5AD4E', 1))
      kids.push(text('queue badge count', x + tabW / 2 + 10, 18, String(pendingCount), 9, 800, T.creamText))
    }
    if (active) kids.push(rect(`tab underline ${label}`, x, RAIL - 8, tabW, 4, '#E0B951'))
  })

  kids.push(rect('profile rule', W - 196, 0, 1, RAIL, '#2E5744'))
  kids.push(rect('avatar', W - 178, 24, 36, 36, '#D8BA70', 2))
  kids.push(text('avatar initials', W - 166, 34, role === 'student' ? 'MS' : 'MD', 12, 800, T.creamText))
  kids.push(text('profile name', W - 132, 27, role === 'student' ? 'Maria Clara Santos' : 'Mark Joven S. Dumas', 11, 700, '#FFFFFF'))
  kids.push(text('profile detail', W - 132, 45, role === 'student' ? '2024-00142' : 'OJT Coordinator', 9.5, 400, '#8DA99A'))

  return frame('Navigation rail', 0, 0, W, RAIL, kids, { fill: T.rail })
}

/** The 54px bone-coloured breadcrumb bar under the rail. */
function breadcrumb(crumb, role) {
  return [
    rect('breadcrumb bar', 0, RAIL, W, BAR, T.barBg),
    rect('breadcrumb rule', 0, RAIL + BAR - 1, W, 1, '#D5D1C5'),
    rect('breadcrumb accent', 0, RAIL + BAR - 2, 70, 2, '#C89B32'),
    text('breadcrumb desk', 40, RAIL + 20, role === 'student' ? 'STUDENT DESK' : 'COORDINATOR DESK', 9, 800, '#8A9089'),
    rect('breadcrumb slash', 160, RAIL + 24, 20, 1, '#C0BDB3'),
    text('breadcrumb page', 194, RAIL + 17, crumb, 13, 700, T.body),
    rect('role pill', W - 258, RAIL + 11, 216, 32, '#F8F6EF', 2, '#CBC8BD'),
    rect('role dot', W - 244, RAIL + 23, 7, 7, '#10B981', 4),
    text('role label', W - 230, RAIL + 19, role === 'student' ? 'STUDENT PORTAL' : 'COORDINATOR PORTAL', 10, 800, T.body),
    rect('bell', W - 34 - 34, RAIL + 10, 34, 34, '#F9F7F1', 2, '#CBC9BF'),
    text('bell glyph', W - 58, RAIL + 18, '○', 13, 400, T.muted),
  ]
}

/** Backdrop wash + the faint 32px registry grid the app shell paints. */
function canvasGround() {
  const kids = [rect('ground', 0, 0, W, 900, T.paper)]
  for (let x = 0; x < W; x += 32) kids.push(rect(`grid v${x}`, x, 0, 1, 900, '#123C2B', 0, null, 0.03))
  for (let y = 0; y < 900; y += 32) kids.push(rect(`grid h${y}`, 0, y, W, 1, '#123C2B', 0, null, 0.03))
  return kids
}

// ---------------------------------------------------------------- reference data
// Companies: server/src/seed.js (quota / occupied), order preserved.
const COMPANIES = [
  { name: 'Metro Dasmariñas Medical Center', addr: 'Salitran II, Dasmariñas, Cavite', field: 'Clinical Support', quota: 10, occupied: 6 },
  { name: 'De La Salle University – Dasmariñas', addr: 'Bagong Bayan, Dasmariñas, Cavite', field: 'Guidance & Counseling', quota: 6, occupied: 3 },
  { name: 'Cavite Provincial HR Office', addr: 'Trece Martires City, Cavite', field: 'Human Resources', quota: 12, occupied: 5 },
  { name: 'Unilever Philippines, Inc.', addr: 'General Trias, Cavite', field: 'Industrial Psychology', quota: 8, occupied: 8 },
  { name: 'Wellness First Psychological Services', addr: 'Imus City, Cavite', field: 'Clinical Support', quota: 5, occupied: 3 },
]

// Students: server/src/seed.js roster, with the placement round-robin it applies.
const STUDENTS = [
  { name: 'Maria Clara Santos', email: 'maria.santos@kld.edu.ph', id: '2024-00142', company: COMPANIES[0], hours: 320, verified: 3, of: 7 },
  { name: 'Juan Miguel Reyes', email: 'juan.reyes@kld.edu.ph', id: '2024-00143', company: COMPANIES[1], hours: 400, verified: 7, of: 7 },
  { name: 'Andrea Lyn Cruz', email: 'andrea.cruz@kld.edu.ph', id: '2024-00144', company: COMPANIES[2], hours: 400, verified: 7, of: 7 },
  { name: 'Kyle Adrian Mercado', email: 'kyle.mercado@kld.edu.ph', id: '2024-00145', company: COMPANIES[3], hours: 210, verified: 7, of: 7 },
  { name: 'Bea Camille Dizon', email: 'bea.dizon@kld.edu.ph', id: '2024-00146', company: COMPANIES[4], hours: 388, verified: 7, of: 7 },
]

// Checklist: server/src/checklist.js, in order. Maria's rows follow the seed:
// first three verified, the fourth rejected with a remark, the rest unsubmitted.
const PRE_DEPLOYMENT = [
  'Signed Letter of Intent (LOI)',
  'Curriculum Vitae',
  'Medical Clearance / Health Certificate',
  'Student Insurance Policy / Official Receipt',
  'Signed KLD Memorandum of Agreement (MOA)',
  "Parent's / Guardian's Consent Form (Signed)",
  'Certificate of Good Moral Character',
]

const initials = name => name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()

const statusTone = status => ({
  Verified: [T.okBg, T.okInk, T.okLine],
  Approved: [T.okBg, T.okInk, T.okLine],
  Rejected: [T.roseBg, T.rose, T.roseLine],
  'Pending Review': [T.amberBg, T.amber, T.amberLine],
  Pending: [T.amberBg, T.amber, T.amberLine],
  Accepting: [T.okBg, T.okInk, T.okLine],
  Full: [T.roseBg, T.rose, T.roseLine],
  Deployed: [T.blueBg, T.blueInk, T.blueLine],
  Completed: [T.okBg, T.okInk, T.okLine],
  'Pre-deployment': [T.slateBg, T.body, T.slateLine],
}[status] ?? [T.slateBg, T.body, T.slateLine])

// ---------------------------------------------------------------- 01 · Login
function loginScreen() {
  const kids = [
    // Full-bleed campus photograph, darkened — the app's login backdrop.
    rect('campus photograph', 0, 0, W, 900, '#103A2A'),
    rect('campus wash', 0, 0, W, 900, '#092A1D', 0, null, 0.72),
    text('campus watermark', 60, 640, 'KOLEHIYO NG LUNGSOD NG DASMARIÑAS', 13, 800, '#3D6B55', 620),
    text('campus watermark sub', 60, 664, 'City of Dasmariñas, Cavite  ·  kld.edu.ph', 11, 400, '#335C49', 620),

    // Demo role switcher, top-right of the shell.
    rect('role pill', W - 246, 24, 216, 36, '#F8F6EF', 2, '#CBC8BD'),
    rect('role dot', W - 232, 38, 7, 7, '#10B981', 4),
    text('role label', W - 218, 34, 'DEMO: STUDENT PORTAL', 10, 800, T.body),
  ]

  // The centred, gold-bordered access card.
  const cx = (W - 400) / 2
  const cy = 150
  kids.push(rect('card shadow', cx + 10, cy + 10, 400, 572, '#051911', 2, null, 0.22))
  kids.push(rect('login card', cx, cy, 400, 572, '#F7F4EC', 0, '#D8C99E'))
  kids.push(crest(cx + 182, cy + 34, 0.72))
  kids.push(text('login title', cx + 30, cy + 96, 'KLD Intern Portal', 24, 700, T.ink, 340, 'CENTER'))
  kids.push(text('login subtitle', cx + 30, cy + 130, 'Kolehiyo ng Lungsod ng Dasmariñas', 12, 400, T.muted, 340, 'CENTER'))

  kids.push(text('email label', cx + 28, cy + 176, 'Institutional email', 12, 700, T.body))
  kids.push(rect('email input', cx + 28, cy + 196, 344, 46, '#FAF8F2', 2, '#C9C7BD'))
  kids.push(text('email placeholder', cx + 44, cy + 212, 'name@kld.edu.ph', 12, 400, '#98A19B'))

  kids.push(text('password label', cx + 28, cy + 262, 'Password', 12, 700, T.body))
  kids.push(rect('password input', cx + 28, cy + 282, 344, 46, '#FAF8F2', 2, '#C9C7BD'))
  kids.push(text('password placeholder', cx + 44, cy + 298, 'Enter your password', 12, 400, '#98A19B'))

  kids.push(text('remember', cx + 28, cy + 348, '☐  Remember me', 11.5, 400, T.muted))
  kids.push(text('forgot', cx + 268, cy + 348, 'Forgot password?', 11.5, 700, '#14722F'))

  kids.push(rect('sign in shadow', cx + 32, cy + 388, 344, 44, T.goldSoft, 2))
  kids.push(rect('sign in button', cx + 28, cy + 384, 344, 44, '#174D36', 2))
  kids.push(text('sign in label', cx + 28, cy + 399, 'SIGN IN', 12, 800, '#FFFFFF', 344, 'CENTER'))

  kids.push(rect('divider rule', cx + 28, cy + 462, 344, 1, '#D8D5C8'))
  kids.push(rect('divider gap', cx + 140, cy + 454, 120, 17, '#F7F4EC'))
  kids.push(text('divider label', cx + 140, cy + 456, 'DEMO ACCESS', 10, 800, '#98A19B', 120, 'CENTER'))

  const b1 = cx + 28, b2 = cx + 204
  kids.push(rect('demo student', b1, cy + 490, 168, 52, '#F8F5ED', 2, '#CFCDC3'))
  kids.push(rect('demo student icon', b1 + 16, cy + 506, 16, 16, '#174D36', 2))
  kids.push(text('demo student label', b1 + 40, cy + 508, 'Student', 12, 700, T.body))
  kids.push(rect('demo coordinator', b2, cy + 490, 168, 52, '#F8F5ED', 2, '#CFCDC3'))
  kids.push(rect('demo coordinator icon', b2 + 16, cy + 506, 16, 16, '#174D36', 2))
  kids.push(text('demo coordinator label', b2 + 40, cy + 508, 'Coordinator', 12, 700, T.body))

  return { name: '01 · Login', children: kids }
}

// ---------------------------------------------------------------- 02 · Dashboard
function dashboardScreen() {
  const kids = [
    ...canvasGround(),
    navRail('admin', 'Overview'),
    ...breadcrumb('Overview', 'admin'),
    ...pageHeading({
      title: 'Coordinator overview',
      sub: 'Monitor placements, requirements, and deployment readiness across the department.',
      action: [
        rect('add hte shadow', W - 244, HEAD_Y + 36, 196, 44, T.goldSoft, 2),
        rect('add hte button', W - 248, HEAD_Y + 32, 196, 44, '#174D36', 2),
        text('add hte label', W - 248, HEAD_Y + 47, '+  ADD PARTNER HTE', 10, 800, '#FFFFFF', 196, 'CENTER'),
      ],
    }),
  ]

  // Four KPI cards: 1.5fr 1.5fr 1fr 1fr, first two with a larger figure.
  const kpis = [
    { key: 'students', icon: 'users', label: 'Student records', value: '5', sub: '5 placed', tall: true },
    { key: 'companies', icon: 'building', label: 'Partner companies', value: '5', sub: '3 with open slots', tall: true },
    { key: 'pending', icon: 'file', label: 'Awaiting verification', value: '2', sub: 'documents in queue', tall: false, amberTop: true },
    { key: 'certificates', icon: 'shield', label: 'Certificates issued', value: '0', sub: '31 requirements verified', tall: false },
  ]
  const wide = [0.30, 0.30, 0.20, 0.20]
  const gap = 11
  let kx = CONTENT_X
  kpis.forEach((k, i) => {
    const kw = (CONTENT_W - gap * 3) * wide[i]
    const kh = k.tall ? 190 : 162
    kids.push(...card(`KPI card ${i + 1}`, kx, 272, kw, kh, [
      text(`KPI label ${i + 1}`, kx + 19, 294, k.label.toUpperCase(), 9.5, 800, T.faint),
      rect(`KPI icon ${i + 1}`, kx + kw - 53, 290, 34, 34, '#EDF0EA', 2),
      rect(`KPI icon glyph ${i + 1}`, kx + kw - 42, 301, 12, 12, T.green, 1),
      text(`KPI value ${i + 1}`, kx + 19, 330, k.value, k.tall ? 38 : 28, 700, T.ink2),
      text(`KPI sub ${i + 1}`, kx + 19, k.tall ? 388 : 372, k.sub, 11, 400, T.muted),
    ], k.amberTop ? '#C08A20' : T.green))
    kx += kw + gap
  })

  // Left: action center — three buttons in a 1fr 1fr grid, last spanning both.
  const panelW = (CONTENT_W * 0.55) - gap
  const panelY = 490
  kids.push(...card('Action center', CONTENT_X, panelY, panelW, 300, [
    text('action title', CONTENT_X + 21, panelY + 20, 'Action center', 17, 600, T.ink2),
    text('action sub', CONTENT_X + 21, panelY + 46, 'Items requiring coordinator attention', 11, 400, T.muted),
    rect('action head rule', CONTENT_X + 21, panelY + 70, panelW - 42, 1, '#DEDBD2'),
  ]))

  const actions = [
    { title: '2 requirements await review', body: 'Submitted documents waiting on a coordinator decision', badge: { label: 'Review queue', fg: T.amber, bg: T.amberBg, line: T.amberLine, w: 92 }, icon: '#FDF3E3' },
    { title: '1 company near full capacity', body: 'Two or fewer slots remain at each location', badge: { label: 'Capacity alert', fg: T.rose, bg: T.roseBg, line: T.roseLine, w: 104 }, icon: '#FBEDEF' },
    { title: '2 interns ready for endorsement', body: 'Placement confirmed and every requirement verified', badge: { label: 'Ready', fg: T.okInk, bg: T.okBg, line: T.okLine, w: 70 }, icon: T.okBg },
  ]
  actions.forEach((a, i) => {
    const col = i < 2 ? i : 0
    const row = i < 2 ? 0 : 1
    const aw = i < 2 ? (panelW - 42 - 10) / 2 : panelW - 42
    const ax = CONTENT_X + 21 + col * ((panelW - 42 - 10) / 2 + 10)
    const ay = panelY + 84 + row * 104
    kids.push(rect(`action ${i + 1}`, ax, ay, aw, 98, T.card, 1, '#DEDBD2'))
    kids.push(rect(`action icon ${i + 1}`, ax + 14, ay + 16, 32, 32, a.icon, 2))
    kids.push(rect(`action icon glyph ${i + 1}`, ax + 24, ay + 26, 12, 12, T.muted, 1))
    kids.push(text(`action title ${i + 1}`, ax + 56, ay + 14, a.title, 12, 700, T.ink, aw - 70))
    kids.push(text(`action body ${i + 1}`, ax + 56, ay + 34, a.body, 10, 400, T.muted, aw - 140))
    kids.push(...badge(`action badge ${i + 1}`, ax + 14, ay + 66, a.badge))
  })

  // Right: placement by field.
  const rx = CONTENT_X + panelW + gap
  const rw = CONTENT_W - panelW - gap
  kids.push(...card('Placement by field', rx, panelY, rw, 300, [
    text('placement title', rx + 21, panelY + 20, 'Placement by field', 17, 600, T.ink2),
    text('placement sub', rx + 21, panelY + 46, '5 currently placed interns', 11, 400, T.muted),
    rect('placement head rule', rx + 21, panelY + 70, rw - 42, 1, '#DEDBD2'),
  ]))
  const fields = [['Clinical Support', 2], ['Guidance & Counseling', 1], ['Human Resources', 1], ['Industrial Psychology', 1]]
  fields.forEach(([field, count], i) => {
    const y = panelY + 92 + i * 50
    kids.push(text(`field name ${i + 1}`, rx + 21, y, field, 11.5, 600, T.ink))
    kids.push(text(`field count ${i + 1}`, rx + rw - 40, y, String(count), 11.5, 800, T.ink))
    kids.push(rect(`field track ${i + 1}`, rx + 21, y + 22, rw - 42, 7, '#E7E4DA'))
    kids.push(rect(`field fill ${i + 1}`, rx + 21, y + 22, (rw - 42) * (count / 2), 7, T.green))
  })

  // Recent department activity — flush with the 900px screen edge.
  const ay2 = 800
  kids.push(...card('Recent activity', CONTENT_X, ay2, CONTENT_W, 96, [
    text('activity title', CONTENT_X + 21, ay2 + 14, 'Recent department activity', 16, 600, T.ink2),
    text('activity sub', CONTENT_X + 21, ay2 + 38, 'Latest changes across intern records', 10.5, 400, T.muted),
    text('activity link', W - CONTENT_X - 132, ay2 + 18, 'VIEW AUDIT LOGS  ›', 9.5, 800, T.green),
    rect('activity head rule', CONTENT_X + 21, ay2 + 58, CONTENT_W - 42, 1, '#DEDBD2'),
    rect('activity dot', CONTENT_X + 21, ay2 + 74, 7, 7, T.green2, 4),
    text('activity row', CONTENT_X + 40, ay2 + 70, 'Issued a document — Endorsement for Internship — Andrea Lyn Cruz', 10.5, 400, T.body),
    text('activity time', W - CONTENT_X - 160, ay2 + 70, '2 hours ago', 10.5, 400, T.faint),
  ]))

  return { name: '02 · Coordinator overview', children: kids }
}

// ---------------------------------------------------------------- 03 · Documents
const DOC_TABS = ['Letter of Intent', 'Endorsement for Internship', 'Memorandum of Agreement', 'Letter of Introduction / Intent for Collaboration']

function documentsScreen() {
  const kids = [
    ...canvasGround(),
    navRail('admin', 'Institutional Documents'),
    ...breadcrumb('Institutional Documents', 'admin'),
    ...pageHeading({
      title: 'Institutional documents',
      sub: "Rendered from live records using the office's own templates.",
      action: [...badge('official badge', W - CONTENT_X - 126, HEAD_Y + 44, 'Official wording', T.okInk, T.okBg, T.okLine, 126)].map((n,i)=>i===0?{...n,y:HEAD_Y+46}:n),
    }),
  ]

  // Tabs: 54px tall, uppercase, active tab carries a 3px green underline.
  const tabW = CONTENT_W / 4
  DOC_TABS.forEach((t, i) => {
    const x = CONTENT_X + i * tabW
    const active = i === 2
    kids.push(text(`tab ${i + 1}`, x + 8, 286, t.toUpperCase(), 10, active ? 800 : 700, active ? T.green : T.muted, tabW - 16))
    if (active) kids.push(rect('tab active rule', x + 8, 312, tabW * 0.62, 3, T.green))
  })
  kids.push(rect('tabs rule', CONTENT_X, 314, CONTENT_W, 1, '#CECBBF'))

  // The MoA compliance note: an institutional instrument, not a per-student form.
  kids.push(rect('compliance note', CONTENT_X, 332, CONTENT_W, 62, '#F0F4EE', 2, '#CBD6C6'))
  kids.push(rect('compliance accent', CONTENT_X, 332, 4, 62, '#174D36'))
  kids.push(text('compliance title', CONTENT_X + 22, 346, 'Institutional instrument', 12, 700, T.green))
  kids.push(text('compliance body', CONTENT_X + 22, 364, 'The full sixteen-article agreement, including the notarial acknowledgment. Have legal counsel review it before it is executed.', 11, 400, T.muted, CONTENT_W - 44))

  // Preview panel with the paper inside.
  const pW = CONTENT_W * 0.74
  const pY = 412
  kids.push(rect('preview shadow', CONTENT_X + 3, pY + 3, pW, 470, '#263C30', 2, null, 0.06))
  kids.push(rect('preview panel', CONTENT_X, pY, pW, 470, '#EFEDE4', 2, T.cardLine))
  kids.push(rect('preview head', CONTENT_X, pY, pW, 58, T.card, 2))
  kids.push(text('preview title', CONTENT_X + 21, pY + 16, 'Preview', 16, 600, T.ink2))
  kids.push(text('preview sub', CONTENT_X + 21, pY + 38, 'Every field resolved from the database', 10.5, 400, T.muted))
  kids.push(rect('preview head rule', CONTENT_X, pY + 57, pW, 1, '#DEDBD2'))

  const px = CONTENT_X + (pW - 470) / 2, py = pY + 78
  kids.push(rect('paper shadow', px + 6, py + 6, 470, 360, '#D7D2C5', 1))
  kids.push(rect('paper', px, py, 470, 360, '#FDFCF8', 1, '#C5C1B6'))
  kids.push(text('paper title', px + 40, py + 24, 'MEMORANDUM OF AGREEMENT', 11, 800, T.ink, 390, 'CENTER'))
  const lines = [
    ['KNOW ALL PERSONS BY THESE PRESENTS:', 800],
    ['This Memorandum of Agreement (the "Agreement") is made and entered into', 400],
    ['this 7 December 2026 at the City of Dasmariñas, Cavite, by and between:', 400],
    ['KOLEHIYO NG LUNGSOD NG DASMARIÑAS, a locally funded higher educational', 400],
    ['institution by the City Government of Dasmariñas with principal address at', 400],
    ['Brgy. Burol Main, City of Dasmariñas, Cavite 4114, represented herein by its', 400],
    ['President / College Administrator, DR. JUANITO O. CABANIAS, LPT.', 400],
    ['— and —', 400],
    ['ARTICLE I — PURPOSE AND SCOPE', 800],
    ['ARTICLE II — TERM', 800],
    ['ARTICLE III — PLACEMENT PROCEDURE', 800],
    ['ARTICLE IV — RESPONSIBILITIES OF KLD', 800],
  ]
  lines.forEach(([line, weight], i) => {
    kids.push(text(`paper line ${i + 1}`, px + 40, py + 62 + i * 21, line, 8.5, weight, T.body, 390))
  })

  // Actions aside.
  const ax = CONTENT_X + pW + 12
  const aw = CONTENT_W - pW - 12
  kids.push(...card('Actions', ax, pY, aw, 268, [
    text('actions title', ax + 21, pY + 18, 'Actions', 16, 600, T.ink2),
    rect('download button', ax + 21, pY + 48, aw - 42, 42, '#FDFCF8', 2, '#BCBDB5'),
    text('download label', ax + 21, pY + 63, 'DOWNLOAD DRAFT PDF', 10, 800, T.body, aw - 42, 'CENTER'),
    text('download hint', ax + 21, pY + 102, 'A draft is not recorded anywhere. Use it to check the wording before issuing.', 9.5, 400, T.muted, aw - 42),
    rect('issue button', ax + 21, pY + 152, aw - 42, 42, '#1B6545', 2),
    text('issue label', ax + 21, pY + 167, 'ISSUE AND FILE THIS DOCUMENT', 10, 800, '#FFFFFF', aw - 42, 'CENTER'),
    text('issue hint', ax + 21, pY + 206, 'Issuing stores the exact bytes against the student, so a later profile edit cannot change what the host partner received.', 9.5, 400, T.muted, aw - 42),
  ]))

  kids.push(...card('Issued documents', ax, pY + 280, aw, 190, [
    text('issued title', ax + 21, pY + 298, 'Issued documents', 16, 600, T.ink2),
    text('issued empty', ax + 21, pY + 330, 'Nothing issued yet.', 10, 400, T.faint),
  ]))

  return { name: '03 · Institutional documents', children: kids }
}

// ---------------------------------------------------------------- 04 · Requirements
function requirementsScreen() {
  const kids = [
    ...canvasGround(),
    navRail('student', 'Requirements', 0),
    ...breadcrumb('Requirements', 'student'),
    ...pageHeading({
      title: 'Requirement uploads',
      sub: 'Submit clear, legible PDF or image scans for coordinator verification.',
      action: [...badge('verified badge', W - CONTENT_X - 118, HEAD_Y + 44, '3 of 7 verified', T.amber, T.amberBg, T.amberLine, 118)],
    }),
  ]

  // Phase tabs sit under the heading rule, then the two-column card board.
  // Seven items in a 1fr 1fr grid is four rows; each card is sized so all four
  // fit on one 900px screen rather than half the list falling off the frame.
  kids.push(text('tab pre', CONTENT_X, 288, 'PRE-DEPLOYMENT REQUIREMENTS  ·  7', 9.5, 800, T.green))
  kids.push(rect('tab active rule', CONTENT_X, 308, 232, 3, T.green))
  kids.push(text('tab post', CONTENT_X + 270, 288, 'POST-OJT DELIVERABLES  ·  4', 9.5, 700, T.muted))
  kids.push(rect('tabs rule', CONTENT_X, 311, CONTENT_W, 1, '#CECBBF'))

  const statuses = ['Verified', 'Verified', 'Verified', 'Rejected', 'Not Submitted', 'Not Submitted', 'Not Submitted']
  const remarks = 'The receipt is blurry. Please upload a clear scan.'
  PRE_DEPLOYMENT.forEach((name, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const cw = (CONTENT_W - 12) / 2
    const cx = CONTENT_X + col * (cw + 12)
    const cy = 326 + row * 132
    const status = statuses[i]
    const tone = statusTone(status)
    const rejected = status === 'Rejected'
    const submitted = status === 'Verified' || rejected

    kids.push(rect(`req shadow ${i + 1}`, cx + 3, cy + 3, cw, 124, '#263C30', 2, null, 0.06))
    kids.push(rect(`req card ${i + 1}`, cx, cy, cw, 124, rejected ? '#FFFCFB' : T.card, 2, rejected ? '#E9C9CC' : T.cardLine))
    kids.push(text(`req name ${i + 1}`, cx + 18, cy + 14, name, 11, 700, T.ink, cw - 130))
    kids.push(...badge(`req status ${i + 1}`, cx + cw - 110, cy + 12, status, tone[1], tone[0], tone[2], 92))
    kids.push(rect(`req name rule ${i + 1}`, cx + 18, cy + 44, cw - 36, 1, '#DEDBD2'))

    if (submitted) {
      kids.push(rect(`file chip ${i + 1}`, cx + 18, cy + 56, 26, 26, T.roseBg, 1))
      kids.push(text(`file chip label ${i + 1}`, cx + 22, cy + 63, 'PDF', 7.5, 800, T.rose))
      kids.push(text(`file name ${i + 1}`, cx + 52, cy + 62, `${name.replace(/[^\w]+/g, '_')}.pdf`, 9.5, 600, T.body, cw - 240))
      kids.push(text(`submitted ${i + 1}`, cx + cw - 176, cy + 62, '7 Dec 2026', 9.5, 400, T.faint))
      kids.push(rect(`open button ${i + 1}`, cx + cw - 96, cy + 55, 78, 28, '#FDFCF8', 2, '#BCBDB5'))
      kids.push(text(`open label ${i + 1}`, cx + cw - 96, cy + 63, 'Open', 9, 700, T.body, 78, 'CENTER'))
    } else {
      kids.push(rect(`dropzone ${i + 1}`, cx + 18, cy + 54, cw - 36, 58, '#F4F1E9', 2, '#CFCCC2'))
      kids.push(text(`dropzone label ${i + 1}`, cx + 18, cy + 68, 'Choose a file  ·  PDF, PNG or JPG', 9.5, 700, T.muted, cw - 36, 'CENTER'))
      kids.push(text(`dropzone note ${i + 1}`, cx + 18, cy + 86, 'Up to 3 MB on the hosted deployment', 8.5, 400, T.faint, cw - 36, 'CENTER'))
    }

    if (rejected) {
      kids.push(rect('rejection callout', cx + 14, cy + 88, cw - 28, 28, T.roseBg, 2))
      kids.push(rect('rejection accent', cx + 14, cy + 88, 4, 28, '#BE3446'))
      kids.push(text('rejection remark', cx + 28, cy + 96, remarks, 9, 400, '#9B2B39', cw - 46))
    }
  })

  kids.push(rect('upload rule note', CONTENT_X, 856, CONTENT_W, 32, '#E9E6DC', 2, '#D1CEC3'))
  kids.push(text('upload rule text', CONTENT_X + 18, 866, 'PDF, PNG, or JPG · Maximum 3 MB on the hosted deployment (10 MB when running locally)', 9.5, 400, T.muted))

  return { name: '04 · Student requirements', children: kids }
}

// ---------------------------------------------------------------- 05 · Queue
function queueTable(y) {
  const kids = []
  kids.push(rect('queue panel', CONTENT_X, y, CONTENT_W, 372, T.card, 2, T.cardLine))
  kids.push(rect('queue head', CONTENT_X, y, CONTENT_W, 44, T.headBg, 2))
  const cols = [['STUDENT', 22], ['DOCUMENT TYPE', 330], ['SUBMITTED', 660], ['STATUS', 830], ['ACTION', 1060]]
  cols.forEach(([c, dx]) => kids.push(text(`qcol ${c}`, CONTENT_X + dx, y + 15, c, 9, 800, '#5E6B64')))

  const rows = [
    ['Maria Clara Santos', '2024-00142 · BS Psychology 4A', 'Student Insurance Policy / Official Receipt', '7 Dec 2026, 4:12 PM', 'Pending Review'],
    ['Juan Miguel Reyes', '2024-00143 · BS Psychology 4A', 'Certificate of Good Moral Character', '7 Dec 2026, 2:48 PM', 'Pending Review'],
    ['Andrea Lyn Cruz', '2024-00144 · BS Psychology 4B', 'Medical Clearance / Health Certificate', '6 Dec 2026, 9:03 AM', 'Verified'],
    ['Kyle Adrian Mercado', '2024-00145 · BS Psychology 4A', 'Curriculum Vitae', '5 Dec 2026, 5:26 PM', 'Verified'],
  ]
  rows.forEach(([student, meta, doc, when, status], i) => {
    const ry = y + 44 + i * 66
    const tone = statusTone(status)
    kids.push(rect(`qrow rule ${i + 1}`, CONTENT_X, ry + 65, CONTENT_W, 1, '#E3E0D7'))
    kids.push(rect(`q avatar ${i + 1}`, CONTENT_X + 22, ry + 18, 30, 30, '#E3EDE5', 2))
    kids.push(text(`q initials ${i + 1}`, CONTENT_X + 28, ry + 26, initials(student), 9, 800, T.green))
    kids.push(text(`q student ${i + 1}`, CONTENT_X + 62, ry + 14, student, 11, 700, T.ink))
    kids.push(text(`q student meta ${i + 1}`, CONTENT_X + 62, ry + 31, meta, 9.5, 400, T.faint))
    kids.push(text(`q doc ${i + 1}`, CONTENT_X + 330, ry + 22, doc, 10.5, 400, T.body, 300))
    kids.push(text(`q when ${i + 1}`, CONTENT_X + 660, ry + 22, when, 10, 400, T.muted))
    kids.push(...badge(`q status ${i + 1}`, CONTENT_X + 830, ry + 20, status, tone[1], tone[0], tone[2], 100))
    kids.push(rect(`review button ${i + 1}`, CONTENT_X + 1060, ry + 16, 140, 32, '#FDFCF8', 2, '#BCBDB5'))
    kids.push(text(`review label ${i + 1}`, CONTENT_X + 1060, ry + 25, 'Review document', 9.5, 700, T.body, 140, 'CENTER'))
  })
  return kids
}

function verificationScreen() {
  const kids = [
    ...canvasGround(),
    navRail('admin', 'Verification Queue'),
    ...breadcrumb('Verification Queue', 'admin'),
    ...pageHeading({
      title: 'Requirement verification queue',
      sub: "Review submitted scans and update each student's compliance record.",
      action: [...badge('pending badge', W - CONTENT_X - 134, HEAD_Y + 44, '2 pending reviews', T.amber, T.amberBg, T.amberLine, 134)],
    }),
  ]

  // Filter bar (search + status select) on the bone strip.
  kids.push(rect('filter bar', CONTENT_X, 246, CONTENT_W, 56, T.headBg, 2, '#D1CEC3'))
  kids.push(rect('search box', CONTENT_X + 8, 254, 620, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('search placeholder', CONTENT_X + 26, 268, 'Search student, ID or document...', 11, 400, '#98A19B'))
  kids.push(rect('status select', CONTENT_X + 638, 254, 190, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('status select label', CONTENT_X + 654, 268, 'Status: All', 11, 600, T.body))

  kids.push(...queueTable(318))
  return { name: '05 · Verification queue', children: kids }
}

// ---------------------------------------------------------------- 06 · Review drawer
function reviewDrawerScreen() {
  const base = verificationScreen()
  const dim = rect('backdrop', 0, 0, W, 900, '#09281C', 0, null, 0.62)

  const dx = W - 940
  const dw = 940
  const kids = [
    ...base.children,
    dim,
    rect('drawer shadow', dx - 6, 0, 6, 900, '#051911', 0, null, 0.25),
    rect('review drawer', dx, 0, dw, 900, T.card),
    rect('drawer top rule', dx, 0, dw, 5, '#174D36'),

    text('drawer eyebrow', dx + 34, 32, 'DOCUMENT REVIEW', 10, 800, '#9B6B14'),
    text('drawer title', dx + 34, 50, 'Student Insurance Policy / Official Receipt', 20, 700, T.ink2),
    rect('drawer close', dx + dw - 62, 30, 32, 32, '#EDEAE0', 2, '#CBC8BD'),
    text('drawer close glyph', dx + dw - 53, 38, '×', 15, 700, T.muted),
    rect('drawer rule', dx + 34, 92, dw - 68, 1, '#DEDBD2'),

    // Left: the scanned page.
    rect('scan area', dx + 34, 108, 520, 500, '#E4E1D6', 2, '#D3D0C5'),
    rect('scan sheet shadow', dx + 168, 128, 380, 460, '#C9C5B8', 1),
    rect('scan sheet', dx + 162, 122, 380, 460, '#FDFCF8', 1, '#C5C1B6'),
    crest(dx + 330, 146, 0.8),
    text('scan org', dx + 192, 200, 'KOLEHIYO NG LUNGSOD NG DASMARIÑAS', 9, 800, T.green, 320, 'CENTER'),
    text('scan doc', dx + 192, 218, 'OFFICIAL STUDENT DOCUMENT', 8, 700, T.faint, 320, 'CENTER'),
    text('scan body', dx + 202, 252, 'This certifies that the student named below is covered by the institutional student insurance policy for the duration of the required practicum programme.', 8.5, 400, T.muted, 300, 'CENTER'),
    rect('scan rule 1', dx + 212, 330, 280, 5, '#E2DFD5'),
    rect('scan rule 2', dx + 212, 348, 280, 5, '#E2DFD5'),
    rect('scan rule 3', dx + 212, 366, 190, 5, '#E2DFD5'),
    text('scan sig', dx + 212, 500, 'Signature over printed name', 8, 400, T.faint, 280, 'CENTER'),
    rect('scan open button', dx + 34, 626, 520, 38, '#FDFCF8', 2, '#BCBDB5'),
    text('scan open label', dx + 34, 639, 'OPEN IN A NEW TAB', 10, 800, T.body, 520, 'CENTER'),

    // Right: the coordinator's decision panel.
    text('meta heading', dx + 580, 118, 'Student details', 15, 600, T.ink2),
    text('meta name label', dx + 580, 150, 'STUDENT NAME', 8.5, 800, T.faint),
    text('meta name', dx + 580, 164, 'Maria Clara Santos', 11.5, 700, T.ink),
    text('meta id label', dx + 580, 190, 'STUDENT NUMBER', 8.5, 800, T.faint),
    text('meta id', dx + 580, 204, '2024-00142', 11.5, 600, T.body),
    text('meta program label', dx + 580, 230, 'PROGRAM & SECTION', 8.5, 800, T.faint),
    text('meta program', dx + 580, 244, 'BS Psychology 4A', 11.5, 600, T.body),
    text('meta submitted label', dx + 580, 270, 'SUBMITTED', 8.5, 800, T.faint),
    text('meta submitted', dx + 580, 284, '7 December 2026, 4:12 PM', 11.5, 600, T.body),

    rect('verify note', dx + 580, 320, 326, 74, '#F0F4EE', 2, '#CBD6C6'),
    rect('verify note accent', dx + 580, 320, 3, 74, '#174D36'),
    text('verify note title', dx + 596, 336, 'Verification reminder', 10.5, 700, T.green),
    text('verify note body', dx + 596, 354, 'Confirm the document is complete, readable, and includes all required signatures.', 9.5, 400, T.muted, 296),

    rect('approve button', dx + 580, 414, 326, 44, '#1B6545', 2),
    text('approve label', dx + 580, 429, 'APPROVE & VERIFY', 11, 800, '#FFFFFF', 326, 'CENTER'),

    text('reject label', dx + 580, 480, 'Rejection remarks', 11, 700, T.body),
    text('reject hint', dx + 580, 498, 'Select a common issue or enter a specific instruction for the student.', 9.5, 400, T.muted, 326),
    ...[].concat(['Scan is blurry or unreadable', 'Missing signature', 'Incorrect or expired document'].flatMap((chip, i) => [
      rect(`remark chip ${i + 1}`, dx + 580, 522 + i * 30, 326, 24, '#FDFCF8', 1, '#C9C7BD'),
      text(`remark chip label ${i + 1}`, dx + 592, 528 + i * 30, chip, 9.5, 600, T.body),
    ])),
    rect('remarks input', dx + 580, 616, 326, 74, '#FDFCF8', 1, '#CBC9BF'),
    text('remarks placeholder', dx + 594, 628, 'Enter a specific instruction for the student…', 9.5, 400, '#98A19B', 300),
    rect('reject button', dx + 580, 704, 326, 42, '#FFF1F2', 2, '#FECDD3'),
    text('reject button label', dx + 580, 718, 'REJECT SUBMISSION', 10.5, 800, T.rose, 326, 'CENTER'),
  ]

  return { name: '06 · Review drawer', children: kids }
}

// ---------------------------------------------------------------- 07 · Company selection
function companySelectionScreen() {
  const kids = [
    ...canvasGround(),
    navRail('student', 'Company & Slots', 0),
    ...breadcrumb('Company & Slots', 'student'),
    ...pageHeading({
      title: 'Company & slot selection',
      sub: 'Browse accredited Host Training Establishments and reserve an available slot.',
    }),
  ]

  // Filter bar with search, field select and the availability toggle.
  kids.push(rect('filter bar', CONTENT_X, 246, CONTENT_W, 56, T.headBg, 2, '#D1CEC3'))
  kids.push(rect('search box', CONTENT_X + 8, 254, 520, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('search placeholder', CONTENT_X + 26, 268, 'Search company or field...', 11, 400, '#98A19B'))
  kids.push(rect('field select', CONTENT_X + 538, 254, 220, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('field select label', CONTENT_X + 554, 268, 'Field: All fields', 11, 600, T.body))
  kids.push(rect('toggle', CONTENT_X + 780, 264, 32, 18, '#15803D', 9))
  kids.push(rect('toggle knob', CONTENT_X + 796, 266, 14, 14, '#FFFFFF', 7))
  kids.push(text('toggle label', CONTENT_X + 822, 266, 'Available slots only', 11, 600, T.muted))

  // Result line.
  kids.push(text('result line left', CONTENT_X + 2, 318, '5 of 5 accredited companies', 11, 700, T.body))
  kids.push(text('result line right', W - CONTENT_X - 240, 318, 'Slot availability comes from the database', 11, 400, T.muted))

  // Company cards: two columns; content left, slot meter in a right column
  // separated by a vertical rule (the .company-card grid in index.css).
  COMPANIES.forEach((c, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const cw = (CONTENT_W - 10) / 2
    const cx = CONTENT_X + col * (cw + 10)
    const cy = 342 + row * 174
    const full = c.quota - c.occupied === 0
    const available = c.quota - c.occupied

    kids.push(rect(`company shadow ${i + 1}`, cx + 3, cy + 3, cw, 164, '#263C30', 2, null, 0.06))
    kids.push(rect(`company card ${i + 1}`, cx, cy, cw, 164, T.card, 2, T.cardLine))
    kids.push(rect(`company top rule ${i + 1}`, cx, cy, cw, 3, T.green))
    kids.push(rect(`company logo ${i + 1}`, cx + 19, cy + 20, 38, 38, '#173F2E', 2))
    kids.push(text(`company logo text ${i + 1}`, cx + 19, cy + 32, initials(c.name), 11, 800, '#F1D78F', 38, 'CENTER'))
    kids.push(...badge(`company badge ${i + 1}`, cx + 65, cy + 26, full ? 'Full' : 'Accepting', ...(full ? [T.rose, T.roseBg, T.roseLine] : [T.okInk, T.okBg, T.okLine])))
    kids.push(text(`company name ${i + 1}`, cx + 19, cy + 70, c.name, 15, 600, T.ink2, cw - 200))
    kids.push(text(`company addr ${i + 1}`, cx + 19, cy + 94, c.addr, 10.5, 400, T.muted, cw - 200))
    kids.push(...badge(`company field ${i + 1}`, cx + 19, cy + 116, c.field, T.body, T.slateBg, T.slateLine, Math.max(90, c.field.length * 6 + 24)))

    // Right column: slot meter, then the reserve button under it.
    const sx = cx + cw - 185
    kids.push(rect('slot rule', sx - 18, cy + 16, 1, 132, '#DEDBD2'))
    kids.push(text(`slot value ${i + 1}`, sx, cy + 34, full ? `0 / ${c.quota} slots — Full` : `${available} / ${c.quota} slots remaining`, 10.5, 700, full ? T.rose : T.ink, 165))
    kids.push(text(`slot occupied ${i + 1}`, sx, cy + 52, `${c.occupied} occupied`, 9.5, 400, T.faint))
    kids.push(rect(`slot track ${i + 1}`, sx, cy + 70, 165, 5, '#E7E4DA'))
    kids.push(rect(`slot fill ${i + 1}`, sx, cy + 70, 165 * (c.occupied / c.quota), 5, full ? '#EF4444' : '#22C55E'))
    kids.push(rect(`reserve button ${i + 1}`, sx, cy + 116, 165, 36, full ? '#F1F5F9' : '#FDFCF8', 2, full ? '#E2E8F0' : '#BCBDB5'))
    kids.push(text(`reserve label ${i + 1}`, sx, cy + 126, full ? 'NO SLOTS AVAILABLE' : 'SELECT PLACEMENT  ›', 9, 800, full ? T.faint : T.body, 165, 'CENTER'))
  })

  return { name: '07 · Company selection', children: kids }
}

// ---------------------------------------------------------------- 08 · Deployment
function deploymentScreen() {
  const kids = [
    ...canvasGround(),
    navRail('admin', 'Deployment Tracker'),
    ...breadcrumb('Deployment Tracker', 'admin'),
    ...pageHeading({
      title: 'Intern deployment tracker',
      sub: 'Monitor assigned placements, compliance, and practicum hour progress for all interns.',
    }),
  ]

  kids.push(rect('filter bar', CONTENT_X, 246, CONTENT_W, 56, T.headBg, 2, '#D1CEC3'))
  kids.push(rect('search box', CONTENT_X + 8, 254, 560, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('search placeholder', CONTENT_X + 26, 268, 'Search intern name or email...', 11, 400, '#98A19B'))
  kids.push(rect('company select', CONTENT_X + 578, 254, 210, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('company select label', CONTENT_X + 594, 268, 'All HTE companies', 11, 600, T.body))
  kids.push(rect('status select', CONTENT_X + 796, 254, 210, 40, '#FBFAF6', 1, '#CBC9BF'))
  kids.push(text('status select label', CONTENT_X + 812, 268, 'All deployment statuses', 11, 600, T.body))

  const ty = 318
  kids.push(rect('tracker panel', CONTENT_X, ty, CONTENT_W, 396, T.card, 2, T.cardLine))
  kids.push(rect('tracker head', CONTENT_X, ty, CONTENT_W, 44, T.headBg, 2))
  const cols = [['STUDENT', 22], ['ASSIGNED COMPANY', 330], ['FIELD OF WORK', 630], ['PRE-DEPLOYMENT', 830], ['PRACTICUM HOURS', 1010], ['STATUS', 1210]]
  cols.forEach(([c, dx]) => kids.push(text(`dcol ${c}`, CONTENT_X + dx, ty + 15, c, 9, 800, '#5E6B64')))

  STUDENTS.forEach((s, i) => {
    const ry = ty + 44 + i * 70
    const complete = s.hours >= 400
    const status = complete ? 'Completed' : 'Deployed'
    const tone = statusTone(status)
    const verifiedTone = statusTone(s.verified === s.of ? 'Verified' : 'Pending')

    kids.push(rect(`drow rule ${i + 1}`, CONTENT_X, ry + 69, CONTENT_W, 1, '#E3E0D7'))
    kids.push(rect(`d avatar ${i + 1}`, CONTENT_X + 22, ry + 20, 30, 30, '#E3EDE5', 2))
    kids.push(text(`d initials ${i + 1}`, CONTENT_X + 28, ry + 28, initials(s.name), 9, 800, T.green))
    kids.push(text(`d name ${i + 1}`, CONTENT_X + 62, ry + 16, s.name, 11, 700, T.ink))
    kids.push(text(`d email ${i + 1}`, CONTENT_X + 62, ry + 33, s.email, 9.5, 400, T.faint))
    kids.push(text(`d company ${i + 1}`, CONTENT_X + 330, ry + 24, s.company.name, 10.5, 400, T.body, 280))
    kids.push(...badge(`d field ${i + 1}`, CONTENT_X + 630, ry + 20, s.company.field, T.body, T.slateBg, T.slateLine, Math.max(92, s.company.field.length * 6 + 24)))
    kids.push(...badge(`d verified ${i + 1}`, CONTENT_X + 830, ry + 20, `${s.verified} / ${s.of} Verified`, verifiedTone[1], verifiedTone[0], verifiedTone[2], 104))
    kids.push(text(`d hours ${i + 1}`, CONTENT_X + 1010, ry + 18, `${s.hours} / 400 hrs`, 10, 700, T.ink))
    kids.push(rect(`d track ${i + 1}`, CONTENT_X + 1010, ry + 36, 170, 6, '#E7E4DA'))
    kids.push(rect(`d fill ${i + 1}`, CONTENT_X + 1010, ry + 36, 170 * (s.hours / 400), 6, complete ? T.green : '#22C55E'))
    kids.push(...badge(`d status ${i + 1}`, CONTENT_X + 1210, ry + 20, status, tone[1], tone[0], tone[2], 96))
  })

  return { name: '08 · Deployment tracker', children: kids }
}

// ---------------------------------------------------------------- document
const screens = [
  loginScreen(),
  dashboardScreen(),
  documentsScreen(),
  requirementsScreen(),
  verificationScreen(),
  reviewDrawerScreen(),
  companySelectionScreen(),
  deploymentScreen(),
].map(({ name, children }, i) => ({
  type: 'FRAME',
  name,
  x: (i % 2) * (W + 80),
  y: Math.floor(i / 2) * (900 + 80),
  width: W,
  height: 900,
  fills: [{ type: 'SOLID', color: hex(T.paper) }],
  children,
}))

const document = {
  name: 'KLD Intern Portal — Wireframes',
  document: {
    version: '1.0',
    children: [{ type: 'CANVAS', name: 'Wireframes', children: screens }],
  },
}

fs.writeFileSync(OUT, JSON.stringify(document, null, 2))
console.log(`wrote ${screens.length} screens → ${path.basename(OUT)}`)
screens.forEach(s => console.log(` - ${s.name}: ${s.children.length} layers`))
