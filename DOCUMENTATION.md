# KLD-OJT — KLD Intern Portal

A single-page web application (the "KLD Intern Portal") for managing the BS Psychology On-the-Job Training (OJT) practicum at Kolehiyo ng Lungsod ng Dasmariñas (KLD). It presents three role-based surfaces — an institutional login screen, a student portal, and a coordinator portal — covering placement selection, requirement uploads, document generation and certificate issuance.

> **Current status: MERN application.** React front end, Express API, MongoDB
> database. Sign-in checks a bcrypt hash and issues an httpOnly session cookie;
> students can only reach student routes and coordinators only coordinator routes;
> all records persist and survive a reload. It is **not** an official
> institutional system: see [Known limitations](#known-limitations), which still
> lists what is missing (scalable file storage, email, retention policy).

This document describes the implementation as it exists in the repository and was
verified against the code. Where a claim could be checked by running something,
the command is given so you can check it again.

> **Security posture, environment variables and vulnerability reporting are covered in [SECURITY.md](./SECURITY.md).**

---

> **Running this project.** It is now a MERN app: the React front end needs the
> Express API behind it. The quickest path is `cd server && npm run demo` — with no
> database configured the API starts a temporary in-memory MongoDB and seeds
> itself, so no Atlas account is needed to try it. Data is lost on restart. See
> **`MERN_SETUP.md`** for Atlas, seeding and deploying.
> Starting only the front end will show "Cannot reach the server" on sign-in —
> that is expected, not a bug.

## Table of contents

1. [Project overview](#project-overview)
2. [Main features](#main-features)
3. [Technology stack](#technology-stack)
4. [Project structure](#project-structure)
5. [Important files and responsibilities](#important-files-and-responsibilities)
6. [Installation and setup](#installation-and-setup)
7. [Environment variables and configuration](#environment-variables-and-configuration)
8. [How to run the project](#how-to-run-the-project)
9. [How to build the project](#how-to-build-the-project)
10. [How to test the project](#how-to-test-the-project)
11. [API endpoints](#api-endpoints)
12. [Database structure](#database-structure)
13. [Deployment](#deployment)
14. [Development notes](#development-notes)
15. [Responsive behaviour](#responsive-behaviour)
16. [Design tokens and interaction states](#design-tokens-and-interaction-states)
17. [Known limitations](#known-limitations)

---

## Project overview

KLD-OJT (the "KLD Intern Portal") is a full-stack web application for the BS Psychology On-the-Job Training (OJT) practicum at Kolehiyo ng Lungsod ng Dasmariñas (KLD). The React front end is a single-page app with three surfaces — an institutional sign-in screen, a student portal, and a coordinator portal. An Express API in `server/` sits behind the front end and talks to MongoDB. The browser never connects to the database directly.

| Surface | What it is |
|---|---|
| **Login** | Institutional cover screen. Signs in against the API with email and password; includes `@kld.edu.ph` validation and two demo buttons that use the seeded accounts. |
| **Student portal** | Company and slot selection, document templates and the Letter of Intent builder, requirement uploads, and the certificate of completion. |
| **Coordinator portal** | Overview dashboard, companies and slots, verification queue, deployment tracker, batch document generator, certificate generator, audit logs. |

Navigation inside each portal is just a number: the index of the screen in `STUDENT_NAV` / `ADMIN_NAV` (`src/data/mockData.ts`). There is no router, and the URL does not change between screens. When the app loads, it asks the API who is signed in (`GET /api/auth/me`); the session cookie decides whether you see the login screen or a workspace.

The project started as a Figma Make scaffold. The front end can deploy to GitHub Pages as a static site, or to Vercel (static front end plus serverless API — see `DEPLOY_VERCEL.md`), or anywhere Node runs. GitHub Pages cannot reach a database on its own, so the public Pages link is for looking at the design, not for signing in. See [Deployment](#deployment) and `MERN_SETUP.md`.

---

## Main features

Everything below is wired to the API. A few surfaces still have rough edges, and those are called out rather than papered over.

### Login (`LoginPage`)

- One card over the campus photograph, centred at every width. What remains is the KLD seal, a title, two fields, sign in, and the two demo-access buttons.
- The seal (`public/kld-seal.png`, white plate keyed to transparency) sits above the title. The campus photo (`public/campus-*.jpg`) is the page background under a green gradient scrim.
- The form posts to `/api/auth/login`. If the address does not end in `@kld.edu.ph` an inline hint appears, but sign-in itself is decided by the server. A failed sign-in shows the server's message. The demo buttons sign in as the seeded student or coordinator — they are shortcuts to the same password check, not a bypass.
- Sessions live in an httpOnly cookie (`kld_session`), so JavaScript cannot read it and a refresh restores the session through `/api/auth/me`.

### Role switcher (`RoleSwitcher`)

- A pill in the header (and on the login screen) that jumps between Login Screen, Student Portal and Coordinator Portal. It is a demo shortcut that flips local state; it is not a security boundary. Authorization is enforced by the API — a student who flips the pill still gets 403s from coordinator routes.

### Student portal

- **Company & slot selection** (`CompanySelectionPage`): accredited host training establishments (HTEs) come from the database with field of work, quota, occupied and available slots. Name search, field-of-work filter and an "available slots only" toggle all filter client-side. Selecting a placement opens a confirmation dialog; confirming calls `POST /api/companies/:id/reserve`, which uses an atomic conditional update so two students cannot take the last slot. Full companies render disabled; a search or filter that matches nothing renders an `EmptyState` with a clear-filters action.
- **Document templates & LOI** (`DocumentsPage`):
  - Certificate of Completion card that stays locked until the coordinator issues the certificate (the issued state comes from `/api/certificates/me`).
  - Two official template rows (KLD MOA, Parent's/Guardian's Consent Waiver). The download buttons generate a PDF in the browser (`src/lib/pdf.ts`) from the office's standard undertaking text — the generated page is an extract of the institutional form, not the full multi-page agreement.
  - **Letter of Intent builder**: five editable fields plus a body paragraph, with a live letter-preview panel rendering the institutional letterhead. "Compile & Download LOI PDF" builds the PDF from exactly the fields on screen.
- **Requirement uploads** (`RequirementsPage`): the checklist comes from the database — seven pre-deployment rows and the post-OJT rows defined in `server/src/checklist.js`. Each row shows its status (`Verified` / `Pending Review` / `Rejected` / `Not Submitted`), the uploaded filename, and an upload dialog shared between first upload and re-upload. Files are read as base64 and posted to the API; the server checks magic numbers and the 10 MB limit, stores the bytes in `StoredFile`, and marks the row `Pending Review`. Rejected rows show the coordinator's remarks, and re-uploading clears them. There is no drag-and-drop handler; the empty row reads "Choose a file". The file and eye buttons download the stored bytes.

### Coordinator portal

- **Overview dashboard** (`AdminDashboardPage`): four KPI cards read from `/api/stats` (collection counts), an "action center" list that deep-links to other pages, a "placement by field" bar computed from the companies in the database, and a compact activity table from `/api/activity`.
- **Companies & slot management** (`CompaniesAdminPage`): table of HTEs with quota, occupied, available and status. "Add company" and "Edit" open the same dialog; saving calls the create or update endpoint, the table refreshes from the API, and `available` / `status` are derived server-side.
- **Requirement verification queue** (`VerificationQueuePage`): rows are everything in the database with status `Pending Review`. The review drawer shows the student's details and the actual stored document in an iframe. Approve & verify or reject with remarks (required); both verdicts write through to the database. The queue badge in the rail comes from `/api/stats`; the status filter offers Verified and Rejected even though the queue only lists pending rows — those options never match.
- **Intern deployment tracker** (`DeploymentPage`): read-only table of students with verified-requirement counts, a practicum-hour progress bar and a deployment status derived from hours. The search box and both filter dropdowns above the table are placeholders — they do not filter anything yet.
- **Batch document generator** (`BatchGeneratorPage`): endorsement and certificate tabs, a selectable checklist drawn from `/api/students/eligible` (students who have completed their required hours at a company), and a live formal-document preview. "Generate" builds the PDF in the browser from the current selection and downloads it. Both tabs draw from the same hours-based list; nothing here checks post-OJT verification.
- **Certificate of Completion generator** (`CertificateGeneratorPage`): eligible-intern table with per-row and select-all checkboxes, a toggle between "not yet issued" and "issued", batch issuance through `/api/certificates`, and a full certificate preview that prints through the browser (save as PDF). Issuing certificates writes an audit-log entry naming who issued them and to whom.
- **Audit logs & reports** (`AuditLogsPage`): live activity trail read from `/api/activity`, with search across actor/action/target/IP and a CSV export that walks the API pages and escapes per RFC 4180. The trail is written on real actions, but retention and immutability are not enforced.

---

## Technology stack

Verified against `package.json`, `server/package.json` and the installed lockfiles.

**Runtime (front end)**
- React `^19.0.0` and React DOM `^19.0.0` — the only front-end runtime dependencies. No router, no state library, no UI kit, no PDF library, no date library.

**API (`server/`)**
- Node.js (`>=20`), Express `^4.21.2`
- MongoDB through Mongoose `^8.9.5` (Atlas or any MongoDB URI; falls back to an in-memory database for local demo when `MONGODB_URI` is unset)
- `bcryptjs` for password hashing, `jsonwebtoken` for the session cookie, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `zod` for request validation
- `mongodb-memory-server` + `supertest` for the API test suite (30 tests)

**Build and tooling**
- Vite `^8.1.7`, `@vitejs/plugin-react` `^6.0.0`
- TypeScript `^5.7.0` (installed 5.9.3), `strict: true`
- Tailwind CSS `^4.0.0` via `@tailwindcss/vite` (installed 4.2.2)
- `oxfmt` `^0.76.0` — formatter
- pnpm **10.34.3**, pinned in `package.json` and the deploy workflow; `.mise.toml` / Actions pin Node **22** for the front end

**Deployment**
- GitHub Actions + GitHub Pages (`.github/workflows/deploy.yml`) — static only; the live Pages site has no API behind it and cannot sign in
- Optional Vercel deployment: static front end plus a serverless API under `api/` (see `DEPLOY_VERCEL.md`)
- Any Node host (Render, Railway) works for the API; the database is Atlas M0 or any MongoDB (`MERN_SETUP.md`)

**Fonts** — **Manrope** (UI) and **Newsreader** (display/headings), self-hosted as woff2 under `public/fonts/` and declared in `src/fonts.css` (latin and latin-ext subsets). The app makes no third-party font request at runtime.

## Project structure

```
.
├── .figma/
│   ├── README.md                 Figma Make / Code Layers explanation
│   └── make/
│       ├── site.json             Title, description, robots + a11y flags (read by vite.config.ts)
│       ├── dev.json              Which file changes trigger reinstall / restart
│       ├── deploy.json           { "adapter": "static" }
│       └── dev, install, format, langserver, deploy, deploy-preview, analyze-routes
│                                 Shell scripts used by Figma Make
├── .github/workflows/deploy.yml  CI: build + GitHub Pages deployment
├── .gitattributes                Git LFS tracking rules (100 patterns)
├── .gitignore
├── .mise.toml                    node = "22", npm:pnpm = "10.34.3"
├── AGENTS.md                     Agent/dev guide for the Figma Make scaffold
├── CLAUDE.md                     Contains only "@AGENTS.md"
├── README.md                     Short project readme (see note below)
├── index.html                    Vite HTML shell with figma:* comment slots
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vite.config.ts                Vite config + five custom Figma Make plugins
├── public/
│   ├── favicon.png               96×96 PNG — the KLD seal, transparent background
│   ├── kld-seal.png              512×512 KLD seal, white keyed out to alpha
│   ├── campus-1600.jpg           Login background photo, 1600 px
│   ├── campus-1200.jpg           Login background photo, 1200 px
│   └── campus-800.jpg            Login background photo, 800 px
│   └── .nojekyll                 Keeps GitHub Pages from ignoring _-prefixed files
└── src/
    ├── main.tsx                  React entrypoint (StrictMode)
    ├── App.tsx                   Root: owns the three pieces of app state, picks the portal
    ├── index.css                 Tailwind import + all hand-written component CSS
    ├── vite-env.d.ts             Single-line Vite client type reference
    ├── types.ts                  All shared types (Role, DocumentRecord, Company, …)
    ├── data/
    │   └── mockData.ts           Every seed dataset and UI constant in one place
    ├── lib/
    │   └── documentDisplay.ts    Pure helpers: tone/label mapping, hour maths, initials
    ├── hooks/
    │   └── useDialog.ts          Focus trap, Escape-to-close, focus restore
    ├── components/
    │   ├── primitives.tsx        Icon, Crest, Badge
    │   ├── shared.tsx            PageHeading, Kpi, ToggleSwitch
    │   ├── feedback.tsx          PrototypeNotice, EmptyState
    │   ├── RoleSwitcher.tsx      Demo role pill + menu
    │   └── Shell.tsx             Nav rail, breadcrumb, notifications, profile
    ├── portals/
    │   └── LoginPage.tsx         Sign-in screen
    ├── student/
    │   ├── StudentPortal.tsx     Student page router
    │   ├── CompanySelectionPage.tsx
    │   ├── DocumentsPage.tsx     Templates, LOI builder, CertificateSheet + CertificateModal
    │   └── RequirementsPage.tsx  Requirement checklist + re-upload dialog
    └── admin/
        ├── AdminPortal.tsx       Coordinator page router + AdminPage index map
        ├── AdminDashboardPage.tsx
        ├── CompaniesAdminPage.tsx
        ├── VerificationQueuePage.tsx
        ├── DeploymentPage.tsx
        ├── BatchGeneratorPage.tsx
        ├── CertificateGeneratorPage.tsx
        ├── AuditLogsPage.tsx
        └── ActivityTable.tsx     Shared by the dashboard and the audit page
```

### Repository layout note

`AGENTS.md` is written for the Figma Make environment and states that a Vite dev server is *already running* on `$PORT`. That is true inside Figma Make, **not** when you clone the repository — see [How to run the project](#how-to-run-the-project).

---

## Important files and responsibilities

### `src/App.tsx` — root component and application state

A small root: it holds the three pieces of mutable state, decides which portal to render, and
hosts the one piece of cross-portal business logic.

| State | Type | Purpose |
|---|---|---|
| `role` | `Role` | Which top-level view is shown |
| `preDeploymentDocuments` | `DocumentRecord[]` | 8 pre-deployment requirements, shared with the coordinator queue |
| `postOjtDocuments` | `DocumentRecord[]` | 3 post-OJT deliverables |
| `issuedCertificates` | `Set<string>` | Intern names whose certificate has been issued |

Handlers exposed to the portals:
- `recordReviewDecision(document, decision, remarks?)` — the single write path for verification verdicts. Translates the coordinator queue's document label into the student record name via `QUEUE_TO_REQUIREMENT_LABEL`, then updates `preDeploymentDocuments`. Used by both approve and reject.
- `issueCertificates(studentNames)` — adds names to `issuedCertificates`.

### `src/types.ts`

Every shared type: `Role`, `PortalRole`, `IconName`, `BadgeTone`, `DocumentStatus`,
`ReviewDecision`, `Company`, `DocumentRecord`, `CertificateStudent`, `ReviewQueueRow`,
`CompanyTableRow`, `InternRow`, `ActivityRow`, `NavItem`.

### `src/data/mockData.ts`

All seed data and UI constants — nothing is fetched, persisted or recomputed. Exports
`CURRENT_STUDENT`, `INITIAL_COMPANIES`, `INITIAL_PRE_DEPLOYMENT_DOCUMENTS`,
`INITIAL_POST_OJT_DOCUMENTS`, `COMPANIES_TABLE`, `REVIEW_QUEUE`, `INTERNS`,
`CERTIFICATE_ELIGIBLE_STUDENTS`, `ACTIVITY_LOG`, `CERTIFICATE_ISSUED_ACTIVITY`,
`STUDENT_NAV`, `ADMIN_NAV`, `INITIAL_LETTER_FIELDS`, `OFFICIAL_TEMPLATES`,
`QUICK_REJECTION_REMARKS`, `PLACEMENT_BY_FIELD` and `REQUIRED_PRACTICUM_HOURS`.

Table data uses **named objects** (`ReviewQueueRow`, `InternRow`, …) rather than positional
tuples, so adding a column does not mean renumbering indices at every call site.

### `src/lib/documentDisplay.ts`

Pure presentation helpers with no React dependency: `documentStatusTone`,
`documentStatusLabel`, `reviewQueueTone`, `deploymentStatus`, `completionPercent`,
`initialsOf`, `salutationFor`, `areAllRequirementsVerified`, plus `ROLE_LABELS`.
Lookup maps (`Record<DocumentStatus, BadgeTone>`) replace nested ternaries.

### `src/hooks/useDialog.ts`

The single modal implementation: moves focus inside when the dialog mounts, cycles Tab
within it, closes on Escape, restores focus to the trigger on unmount.

It returns a **callback ref**, not an object ref. Dialogs are conditionally rendered, so the
element does not exist during the first effect; a callback ref is what makes the focus move
fire when the dialog actually appears. Every dialog must also set `role="dialog"`,
`aria-modal="true"` and `aria-labelledby`. The `onClose` callback is held in a ref so inline
arrow functions cannot re-run the effect on every render.

### `src/components/`

- `primitives.tsx` — `Icon` (19 inline SVGs), `Crest`, `Badge`
- `shared.tsx` — `PageHeading`, `Kpi`, `ToggleSwitch` (switch with `aria-pressed`)
- `feedback.tsx` — `PrototypeNotice` (explains an action the build cannot complete)
  and `EmptyState` (shown when a search or filter matches nothing). Both reuse
  `useDialog`, `Icon` and the existing modal/panel styling rather than new patterns.
- `RoleSwitcher.tsx` — demo-only view switcher; not an authorisation boundary
- `Shell.tsx` — nav rail / drawer, breadcrumb, notification menu, profile block; copy per
  role is centralised in `WORKSPACE_COPY`

### `src/portals/`, `src/student/`, `src/admin/`

One file per screen, named `<Screen>Page.tsx`, plus a `StudentPortal` / `AdminPortal` router.
Page indices are **named** rather than numeric: `StudentPage.Requirements`,
`AdminPage.VerificationQueue`, etc. Each index must match its position in `STUDENT_NAV` /
`ADMIN_NAV`, which is noted in both router files.

`CertificateSheet` and `CertificateModal` live in `student/DocumentsPage.tsx` because that is
the only place students open them; the coordinator's certificate page imports them from there.

### `src/index.css` (664 lines)

Read it as four layers, in this order:

1. **Base layer** — `@import './fonts.css'` (self-hosted Manrope/Newsreader, no external
   request) and `tailwindcss`, then the hand-written rules for every component class
   (`.login-shell`, `.sidebar`, `.requirement-row`, `.certificate-sheet`, `.modal`, …),
   including two `@media print` blocks.
2. **"KLD civic-academic redesign" layer** — overrides that restyle the same classes
   (serif headings, dark-green rail, square corners, grid-textured background), plus a
   typography/contrast pass.
3. **Responsive layer** — see *Responsive behaviour* below.
4. **Consistency layer** — design tokens and interaction states; see *Design tokens and
   interaction states* below.

**Cascade warning:** because layers 2-4 come *after* the base layer, the last matching rule
wins. Several early media queries were dead for exactly this reason (a base rule later in
the file re-asserted the desktop layout). Add new global rules at the end, or scope them
narrowly — a same-specificity rule added earlier will be silently overridden.

### `src/main.tsx` (10 lines)

Mounts `<App />` into `#root` inside `React.StrictMode`, importing `index.css` first.

### `index.html` (16 lines)

Minimal Vite shell. `lang`, `<title>` and head/body slots are HTML comments (`<!-- figma:lang -->`, `<!-- figma:title -->`, etc.) that `vite.config.ts` replaces at build time.

### `vite.config.ts` (503 lines)

Vite configuration plus six local plugins:

| Plugin | What it does |
|---|---|
| `securityMetaTags` | Injects the enforced CSP and `no-referrer` referrer policy as `<meta>` tags at `order: 'post'`. **CSP exists only in the built HTML** — a dev server never serves it, so CSP must be verified against `pnpm preview`, not `pnpm dev`. |
| `figmaSiteConfiguration` | Injects `site.json` into the HTML shell: title, description, favicon, robots meta, Open Graph/Twitter tags, optional Google Analytics and bypass links. Emits `robots.txt` when `robots.index` is `false` (it is), and serves it in dev. |
| `figmaErrorOverlayReplay` | Replays Vite's error overlay after an HMR reconnect. |
| `figmaReactRefreshBoundaryFallback` | Forces a full reload when a React Fast Refresh boundary is missing, to avoid a stale tree. |
| `figmaMakeKitPlugin` | Exposes a virtual stories module for `/src/**/*.stories.{ts,tsx,js,jsx}` (no stories exist yet). |
| `figmaLinkedPackageSourcemaps` | Rewrites sourcemaps for linked packages. |

It also sets the `@` → `./src` alias, dev/preview servers on `0.0.0.0`, `strictPort`, `allowedHosts: ['.e2b.app']`, and `base` resolution (see next section).

### `tsconfig.json`

`strict: true`, `noEmit`, `jsx: react-jsx`, `moduleResolution: bundler`, `paths: { "@/*": ["./src/*"] }`, `types: ["node"]`. `include` covers `src` and `vite.config.ts`.

### `package.json`

Name `figma-make-app`, `private: true`, `type: module`, no runtime deps beyond React. Scripts:
`dev`, `build` (type-checks, then builds), `preview`, `typecheck`, `format`, `format:check`.
`packageManager: pnpm@10.34.3` and `engines: node >=22 <23, pnpm >=10` pin the toolchain.

---

## Installation and setup

### Prerequisites

- **Node.js 22** (pinned in `.mise.toml`; the CI workflow also uses Node 22)
- **pnpm 10.34.3** (`corepack enable` will pick this up from `.mise.toml` / the workflow)
- Git (Git LFS optional — see below)

### Steps

```bash
git clone https://github.com/World-Dash-Two/KLD-OJT.git
cd KLD-OJT
pnpm install
pnpm dev
```

With `.mise.toml` present, `mise install` provisions Node 22 and pnpm 10.34.3 automatically. `pnpm install --frozen-lockfile` is what CI uses.

### Git LFS

`.gitattributes` declares 100 LFS-tracked patterns (`*.png`, `*.jpg`, `*.pdf`, `*.zip`, …). In this repository the binaries (`public/favicon.png`, `public/kld-seal.png` and the three
`public/campus-*.jpg` files) are committed as **normal files, not LFS pointers** — cloning works
without Git LFS installed. If LFS-tracked assets are added later, run `git lfs install` first and be aware that environments without LFS will receive pointer files instead of real assets.

There are **no required secrets, tokens or API keys** to configure.

---

## Environment variables and configuration

The app itself reads **no** environment variables (`import.meta.env.*` appears nowhere in `src/`). The following are read by `vite.config.ts` and the CI workflow.

### Build/dev variables read by `vite.config.ts`

| Variable | Read by | Effect |
|---|---|---|
| `GITHUB_PAGES` | `vite.config.ts` | When `'true'`, sets `base` to `/<repo-name>/` (derived from `GITHUB_REPOSITORY`) so GitHub Pages assets resolve. If the repo name ends in `.github.io`, falls back to `/`. |
| `GITHUB_REPOSITORY` | `vite.config.ts` | Supplies the repo name for the `base` path above. Set by GitHub Actions automatically. |
| `FIGMA_PUBLIC_URL` | `vite.config.ts` | If set, overrides `base` with `${FIGMA_PUBLIC_URL}/`. Used by the Figma Make hosting environment. |
| `PORT` | `vite.config.ts` | Dev and preview server port. **Defaults to `8443`.** |
| `FIGMA_DEV_SERVER_HOST` | `vite.config.ts` | Dev/preview bind host. Defaults to `0.0.0.0`. |

`strictPort: true` means a busy port fails loudly instead of silently incrementing.

### CI-only variables

| Name | Used in | Purpose |
|---|---|---|
| `GITHUB_TOKEN` | `deploy.yml` | Reads the repository's Pages configuration from the GitHub API to detect `build_type` |
| `github.repository` | `deploy.yml` | Repository slug for that API call |
| `NETLIFY_AUTH_TOKEN` | `deploy.yml` | Optional. Enables the `deploy-netlify` job. Store as a repository **secret**, never in a file. |
| `NETLIFY_SITE_ID` | `deploy.yml` | Optional. Netlify site to deploy to. Store as a repository secret. |

No `.env` file is read. `.gitignore` excludes `.env*` for future use.

### Site configuration — `.figma/make/site.json`

This file **is** the app's content/metadata configuration. Currently:

```json
{
  "title": "KLD Intern Portal — OJT Management",
  "description": "Manage BS Psychology OJT placements, requirements, document generation, and verification in one portal for KLD students and coordinators.",
  "robots": { "index": false },
  "accessibility": { "addBypassLinks": false, "ignoreReducedMotion": false }
}
```

Effects, as implemented by `figmaSiteConfiguration` in `vite.config.ts`:
- `title` → `<title>` and `og:title`; `description` → `<meta name="description">` and `og:description`
- `robots.index: false` → `<meta name="robots" content="noindex, nofollow">` **and** a generated `robots.txt` containing `User-agent: *` / `Disallow: /` (present in `dist/` after a build)
- `icons.icon` → favicon (defaults to `/favicon.png`); `openGraph.image` → social meta tags (unset)
- `analytics.googleAnalyticsId` → injects Google Analytics (unset)
- `customScripts.{headStart,headEnd,bodyStart,bodyEnd}` → injected verbatim (unset)
- `accessibility.addBypassLinks` → injects skip-link CSS/HTML (off)

Two caveats worth knowing:
- `accessibility.ignoreReducedMotion` and `accessibility.addBypassLinks` are also written into `.figma/make/site.json`, but **only `addBypassLinks` is read** by `vite.config.ts`; `ignoreReducedMotion` has no effect in this codebase.
- `vite.config.ts` imports `site.json` at config time, so that file must exist for `pnpm dev` and `pnpm build` to run at all.

### `.figma/make/dev.json`

Controls which changes make Figma Make reinstall dependencies or restart the dev server. `installOn: ["package.json"]`, `restartOn: []`. Application source changes are handled by Vite HMR and are deliberately excluded.

---

## How to run the project

### Development server

```bash
pnpm dev
```

- Serves on **`http://localhost:8443`** by default (`PORT` overrides it).
- Binds to `0.0.0.0`; `strictPort` is on.
- Hot module replacement is enabled for application source. Changes under `.figma/**` are ignored by the watcher.
- The `figmaSiteConfiguration` plugin serves `/robots.txt` in dev.

Inside Figma Make, use `.figma/make/dev`, which simply runs `pnpm run dev`.

### Production preview

```bash
pnpm build
pnpm preview
```

`pnpm preview` serves the built `dist/` on the same default port 8443.

---

## How to build the project

```bash
pnpm build          # vite build → dist/
```

- Output: `dist/index.html`, `dist/assets/index-<hash>.js`, `dist/assets/index-<hash>.css`,
  `dist/favicon.png`, `dist/kld-seal.png`, `dist/campus-{800,1200,1600}.jpg`, `dist/robots.txt`.
  `public/` is copied verbatim, so anything placed there is served from the site root.
- Last measured bundle: **≈250 kB JS (≈74 kB gzip)** and **≈60 kB CSS (≈14 kB gzip)**.
- `build.minify` is off and **inline sourcemaps** are emitted only when `mode === 'development'`; a normal build is minified with no sourcemaps.
- `dist/` is git-ignored and must not be committed.
- GitHub Pages build (what CI runs):
  ```bash
  GITHUB_PAGES=true pnpm build
  ```
- Figma Make deploy builds: `.figma/make/deploy` (normal) and `.figma/make/deploy-preview` (`pnpm run build --mode development`, i.e. with sourcemaps).

### Formatting

```bash
pnpm format          # oxfmt
```

Note that `oxfmt` here runs with no file arguments, so it formats according to its own defaults; pass paths explicitly if you want a narrower scope.

---

## How to test the project

**The front end has no automated tests.** The root `package.json` has no `test`
script and no front-end runner (Vitest, Jest, Playwright, Cypress) is installed, so
`pnpm test` at the root will not work.

**The API does have a suite:** `cd server && npm test` runs 30 tests against an
in-memory MongoDB, so it needs no database and no configuration.

What else you can run:

| Check | Command | What it validates |
|---|---|---|
| Type checking | `pnpm typecheck` (alias `pnpm exec tsc --noEmit`) | Strict TypeScript across `src/` and `vite.config.ts` |
| Production build | `pnpm build` | Runs `tsc --noEmit` first, then compiles, bundles and emits assets — a type error now fails the build and therefore CI |
| Formatting | `pnpm format` / `pnpm format:check` | oxfmt writes / reports. `format:check` exits non-zero on 35 of 44 files today; it is a report, not a gate |

CI runs `pnpm install --frozen-lockfile` and `pnpm build`. Because `build` runs `tsc --noEmit`
first, CI now has a type-check gate. There is still no lint or test gate, and nothing checks
formatting.

### What was verified manually (and how)

The following was checked with a headless Chromium session against the dev server, and is reported so you know the current baseline; the tooling itself is **not** part of the repository.

- `tsc --noEmit` clean; `pnpm build` clean
- 0 page errors and 0 failed network requests across all screens
- Flows exercised: login → student portal, slot reservation (`4/10 → 3/10` plus the success
  banner), rejected-file re-upload, LOI live preview, coordinator approve and reject
  write-back, certificate issuance
- Accessibility: axe-core (WCAG 2.0/2.1 A + AA) reports no violations on 15 surfaces (9 re-checked after the motion pass),
  including the empty states and notices added in the UX pass
- Focus: all 71 focusable elements show a visible indicator when tabbed
- Responsive: 12 screens × 9 widths from 320 to 2560 px, no horizontal overflow at any of them
- Touch targets ≥44 px on narrow screens; no text below 10 px on phones
- Motion: entry animations confirmed present on the production build (login card,
  seal, KPI cards, dashboard bars, menus), staggered as described above, and
  **absent when `prefers-reduced-motion: reduce` is set**. Cumulative layout
  shift during entry measured at `0.00004`
- **Not** covered anywhere: Firefox/Safari, real iOS or Android browsers (all mobile checks
  were Chromium device-metrics emulation), print/PDF output visually, or any backend behaviour

If you add tests, Vitest is the natural fit for this stack (Vite-native, no config needed for
`.tsx`), but it is not installed.

To reproduce the accessibility and responsive checks above you need Playwright and
`@axe-core/playwright`, neither of which is a project dependency — they were installed
outside the repository for the audit. Adding them as devDependencies plus a `test:e2e`
script is the natural next step if these checks should gate CI.

---

## API endpoints

The app is a MERN stack: the React front end in `src/` talks to an Express API in
`server/`, which stores everything in MongoDB. Every screen reads from the API, so
what you see survives a page reload.

Base URL comes from `VITE_API_URL` at build time. The session lives in an httpOnly
cookie named `kld_session`, so every request is sent with `credentials: 'include'`
and there is no token in JavaScript that an XSS bug could steal.

| Method | Endpoint | Who | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | anyone | Liveness plus database state |
| `POST` | `/api/auth/register` | anyone | Create a **student** account (never a coordinator) |
| `POST` | `/api/auth/login` | anyone | Check the bcrypt hash, set the session cookie |
| `POST` | `/api/auth/logout` | anyone | Clear the cookie |
| `GET` | `/api/auth/me` | signed in | Restore a session on load |
| `GET` | `/api/companies` | signed in | List HTEs; `?q=`, `?field=`, `?status=` |
| `POST` | `/api/companies` | coordinator | Add an HTE |
| `PATCH` | `/api/companies/:id` | coordinator | Edit an HTE (quota, contacts) |
| `POST` | `/api/companies/:id/reserve` | student | Claim a slot (atomic, cannot oversell) |
| `GET` | `/api/companies/:id/students` | coordinator | Roster for one HTE |
| `GET` | `/api/requirements` | signed in | Own checklist; `?phase=pre\|post` |
| `POST` | `/api/requirements/:id/upload` | student (own) | Submit a file for review |
| `GET` | `/api/requirements/queue` | coordinator | Everything awaiting a verdict |
| `POST` | `/api/requirements/:id/review` | coordinator | Approve or reject |
| `GET` | `/api/certificates/me` | student | Own certificate, if issued |
| `GET` | `/api/certificates` | coordinator | All issued certificates |
| `POST` | `/api/certificates` | coordinator | Issue to students who finished their hours |
| `GET` | `/api/students/eligible` | coordinator | COC-eligible students |
| `GET` | `/api/students` | coordinator | Deployment tracker rows |
| `GET` | `/api/stats` | coordinator | The four dashboard cards |
| `GET` | `/api/activity` | coordinator | Audit trail, paginated |

Security properties worth stating plainly, because each one used to be a Critical
finding in the audit:

- **Authentication** — bcrypt at cost 12; the hash is excluded from queries by
  default and never appears in a response.
- **Authorization** — `requireCoordinator` guards every coordinator route. A
  student calling `/api/stats` gets `403`, verified by test.
- **Validation** — every write path parses with Zod before it reaches Mongoose;
  a rejection without remarks is refused.
- **Rate limiting** — 10 login attempts per 15 minutes, 20 registrations per hour.
- **Concurrency** — reserving the last slot uses a conditional `updateOne`, so
  five simultaneous requests for one slot yield exactly one success.
- **Client CSP** — `vite.config.ts` adds the API origin to `connect-src`. Without
  that line the browser silently blocks every request and the app looks broken.

### Running the API

```bash
cd server
cp .env.example .env      # then set MONGODB_URI and JWT_SECRET
npm install
npm run seed              # creates demo accounts and sample data
npm run dev               # http://localhost:4000
```

`npm test` runs 30 tests against an in-memory MongoDB, so it needs no database.

---

## Database structure

MongoDB, via Mongoose. Five collections, all defined in `server/src/models.js`:

| Collection | Holds | Notable rules |
| --- | --- | --- |
| `companies` | Accredited HTEs and their capacity | `available` and `status` are **derived** in a pre-validate hook from `quota` and `occupied`; `occupied > quota` is rejected with a 400 |
| `users` | Students and coordinators | Unique `email`; `passwordHash` is `select: false`; `role` is an enum so a coordinator is a real identity |
| `requirements` | One row per document per student | Unique on `(student, phase, name)`; `Verified`/`Pending Review`/`Rejected`/`Not Submitted` |
| `certificates` | Issued COCs | Unique per student, so a double-click cannot issue twice |
| `activities` | Audit trail | Appended by the API on every write |

One piece of logic that must be preserved when extending this: the coordinator's
queue and the student's checklist use **different labels** for the same document.
That mapping lives in `server/src/routes/requirements.js`:

| Coordinator queue label | Student record name |
|---|---|
| Signed Letter of Intent | Signed Letter of Intent (LOI) |
| Medical Clearance | Medical Clearance / Health Certificate |
| Student Insurance Policy | Student Insurance Policy / Official Receipt |
| Signed KLD MOA | Signed KLD Memorandum of Agreement (MOA) |
| Parent Consent Form | Parent's / Guardian's Consent Form (Signed) |

### What is still not real

- **File storage.** An upload records the *filename* and moves the row to
  `Pending Review`; no bytes are stored and nothing is served back.
- **Retention.** The audit trail is a real log, but nothing enforces a retention
  period or immutability. The UI says "Live records" rather than claiming
  compliance certification.
- **Email.** No notifications are sent, so "Reject & Notify Student" notifies
  nobody outside the app.

---

## Deployment

### GitHub Pages (implemented)

Workflow: `.github/workflows/deploy.yml`, named **Deploy to GitHub Pages**.

- **Triggers:** push to `main`, or manual `workflow_dispatch`
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`; concurrency group `pages`
- **Build job:** checkout → setup pnpm 10.34.3 → setup Node 22 with pnpm cache → `pnpm install --frozen-lockfile` → `pnpm run build` with `GITHUB_PAGES=true` → **detect the repo's Pages publishing source** by calling `GET /repos/{repo}/pages` with `GITHUB_TOKEN`
- **Conditional behaviour:** if the detected `build_type` is `workflow`, it configures Pages and uploads `./dist` as the artifact, and the `deploy` job runs `actions/deploy-pages@v5`. Otherwise the Pages steps are skipped and the `deploy` job does not run.
- **`deploy-netlify` job** (optional): Checkout → Setup pnpm → Setup Node → install → build →
  `netlify deploy --prod`. Every step is gated on `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`;
  without those secrets it logs a notice and exits. This is the only path to real response
  headers, since Pages cannot send them.
- **`public/.nojekyll`** is present so Pages does not strip underscore-prefixed paths.

**Practical consequence:** the workflow deploys only when *Settings → Pages → Source* is set to **GitHub Actions**. This repository was originally on a branch source (`gh-pages`), so pushes to `main` built and verified but did not publish; the source was switched to GitHub Actions on 2026-12-06.

All actions are pinned to full commit SHAs: `checkout@v5`, `setup-node@v5`, `pnpm/action-setup@v5`, `configure-pages@v6`, `upload-pages-artifact@v4`, `deploy-pages@v5`.

Live site: `https://world-dash-two.github.io/KLD-OJT/`

### Base path

`vite.config.ts` derives `base` automatically:
- `FIGMA_PUBLIC_URL` set → `${FIGMA_PUBLIC_URL}/`
- else `GITHUB_PAGES=true` and a repo name not ending in `.github.io` → `/<repo-name>/`
- else → `/`

Because assets are absolute under `/KLD-OJT/`, a plain `pnpm build` **cannot** be served from a subdirectory — use `GITHUB_PAGES=true pnpm build` for Pages.

### Netlify (optional, enables real security headers)

GitHub Pages cannot send response headers. This repository ships `netlify.toml` with a full
header set (CSP with `frame-ancestors 'none'`, `X-Frame-Options`, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy`). The `deploy-netlify` job in `deploy.yml` deploys
`dist/` there automatically once the `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` repository
secrets exist; without them the job logs a notice and is skipped. `public/_headers` and
`public/_redirects` cover hosts that use that convention instead.

### Figma Make

`.figma/make/deploy` runs `pnpm run build` then `figma make deploy --build-dir dist`. It requires the Figma CLI, which is not part of this repository.

### Branch note

Deployment runs from `main`. Work committed to `chua` (or `ong`) is not deployed until merged.

---

## Development notes

- **Module layout.** The app is split by responsibility, not by feature folder: `data/` (seed data), `lib/` (pure helpers), `hooks/` (behaviour), `components/` (chrome and primitives), then one file per screen under `portals/`, `student/` and `admin/`. There is no context and no state library — all shared state still lives in `App`.
- **Naming conventions.** Screens end in `Page`, the routers are `StudentPortal` / `AdminPortal`, handler props read as verbs (`onChangeRole`, `onReviewDocument`, `onIssueCertificates`), and booleans read as predicates (`isFull`, `hasIssuedCertificate`, `allVisibleSelected`). Table data is modelled as named fields rather than positional tuples.
- **Tailwind v4, no config file.** Tailwind is imported with `@import 'tailwindcss'` and wired through `@tailwindcss/vite`. There is **no** `tailwind.config.js` or `postcss.config.js`, and none is needed. Use utility classes in JSX; put theme/global CSS in `src/index.css`.
- **CSS cascade matters.** `src/index.css` has a base layer and a later restyle layer that override the same class names. Also watch selector specificity: `.action-list button>div:nth-child(2)>span` was previously written as `.action-list span`, which silently overrode `.badge-rose` and broke contrast. Prefer scoped selectors over broad descendant ones.
- **Tailwind layer discipline.** Global element styles belong in `@layer base { … }` so utilities still win; CSS outside any layer beats every layer regardless of specificity.
- **Dialog semantics come from `useDialog`.** Any new modal must spread `role="dialog"`, `aria-modal="true"`, an `aria-labelledby` pointing at a heading, and the returned ref. That gives Escape-to-close, a Tab focus trap and focus restore for free. Do not hand-roll a fourth variant.
- **Verification decisions have one write path.** Route approve and reject through
  `applyVerdict` so the coordinator queue and student list stay in sync. The queue seeds its
  rows from `REVIEW_QUEUE` into state on mount; writing verdicts only to the constant used to
  leave the queue showing "Pending" for a document the student already saw as Verified.
- **Screen-reader affordances already in place:** `aria-label` on icon-only buttons, associated `htmlFor`/`id` label pairs on the login form, labelled filter selects, `aria-current` on the active nav item, labelled nav landmarks, and `aria-pressed` on the requirement tabs.
- **Contrast tokens.** Text colours live in `:root` (`--muted`) and in a contrast pass at the end of `index.css`. They were tuned to pass WCAG AA against `#f3f0e8` (page), `#fbfaf6` (panel) and `#e9e6dc` (table head). If you change background colours, re-check contrast.
- **Responsive breakpoints to know:** ≥801 px turns the sidebar into a horizontal top rail
  (7 coordinator tabs fit at 1440 px with 0 px overflow, measured; narrower viewports scroll
  horizontally with a visible scrollbar), ≤800 px turns it into an off-canvas drawer with a
  hamburger and backdrop.
- **Nav labels are short on purpose.** `ADMIN_NAV` / `STUDENT_NAV` use compact labels
  ("Overview", "Verification Queue", "Certificates") so seven tabs fit the rail. Each page's
  `<h1>` carries the full name, so shortening a label costs nothing and lengthening one
  reintroduces horizontal overflow at 1440 px.
- **Type scale floor is 11 px.** The stylesheet once used 5–9 px for table metadata, slot counts
  and audit detail. Every `font-size` was remapped onto a legible floor (min 11 px, inputs 14 px).
  If you add a size below 12 px, check contrast at 4.5:1 — text under 18.66 px bold / 24 px
  normal does not qualify for the relaxed 3:1 large-text rule.
- **Unimplemented actions explain themselves — they never fake success.** This is the one
  project-wide UI rule. Anything the build genuinely cannot do (PDF export, file preview, sign-in,
  audit export) opens `PrototypeNotice` from `components/feedback.tsx`, whose copy names the
  missing capability. Never toast "Downloaded!" or "Saved" for something that did not happen.
  A control that *can* work must work: the field filter really filters, the search really
  searches, and the password toggle really toggles. Empty results render `EmptyState` rather
  than a blank panel.
- **No new dependencies are needed** for typical work here. Everything (icons, dialogs, badges, certificate rendering, print-to-PDF) is hand-written.
- **`AGENTS.md` / `CLAUDE.md`** describe the Figma Make scaffold's assumptions. `CLAUDE.md` contains only `@AGENTS.md`.
- **`README.md`** is a short project readme that overlaps this document: stack, local commands
  and the Pages deploy. It is kept in sync with the deploy workflow — if you change how the
  site is published, update both.
- **Commit identity** for this repository is configured locally, not globally:
  ```bash
  git config user.name  "zenitychu"
  git config user.email "jantzen.chua@cvsu.edu.ph"
  ```

## Responsive behaviour

The stylesheet is desktop-first, and several early media queries were dead: base
rules appearing *later* in the file re-asserted the desktop layout at narrow
widths. The final block of `src/index.css` is therefore an appended layer that
re-composes each area for its available width. It sits last deliberately — moving
it up will re-introduce the conflicts it fixes.

| Width | Layout |
| --- | --- |
| ≤360 px | KPI board 2 compact tracks, certificate scaled to 0.34 |
| ≤480 px | short tab labels, stacked login steps, hidden placement pill, role caption hidden |
| ≤560 px | single-column card grids, requirement cards on two rows, 10 px captions |
| ≤700 px | dashboard boards collapse, action-centre rows wrap, dialogs fit the viewport |
| ≤800 px | sidebar becomes an off-canvas drawer, 44 px touch targets, 16 px inputs |
| ≤900 px | `.admin-overview` collapses (its base rule appears at the end of the sheet) |
| ≥801 px | sidebar is a horizontal rail; `.main` has no left margin |
| ≥1800 px | content capped at 1560 px so lines stay readable |

Two implementation notes worth keeping:

- Sheet scaling uses `--s` with matching negative margins. `transform:scale` does
  not affect layout, so without the negative margins the canvas would keep the
  800×565 layout box and show dead space below the preview.
- `overflow-x:clip` is on `html,body` as a backstop. `hidden` is deliberately not
  used because it would create a scroll container and break the sticky top bar.


---

## Design tokens and interaction states

`:root` carries two token sets: the base one near the top of `src/index.css` and
the institute palette that overrides it later in the file. The second wins, so
edit the institute block when changing brand colour, `--border`, `--muted`,
`--amber` or `--rose`.

The consistency layer at the end of the sheet adds:

| Token | Value | Applies to |
| --- | --- | --- |
| `--radius-control` | `2px` | buttons, inputs, nav items, badges |
| `--radius-card` | `2px` | panels, cards, requirement rows |
| `--ring` | `0 0 0 3px rgba(23,77,54,.28)` | focus ring on every control |
| `--ring-offset` | `2px` | outline offset for unwrapped controls |
| `--ease` | `cubic-bezier(.2,.6,.35,1)` | all interactive transitions |

Interaction states, in the order they appear in the file:

- **Focus** — `:focus-visible` draws a 2px `--green` ring on every button, link,
  input, select, textarea and `[tabindex]` element. Wrapped fields (`.input-wrap`,
  `.searchbox`) ring on the container instead, so the two never double up.
- **Hover** — every interactive element changes at least one of background,
  border, colour or shadow. The 1px lift on cards and primary buttons is
  suppressed under `@media(hover:none)` so it does not latch on touch.
- **Disabled** — opacity `.5`, `cursor:not-allowed`, no transform, no shadow.
- **Error / success** — `.validation.error` and `.input-wrap.input-error` share
  `--rose`; `.field-success` mirrors it with `--green2`.
- **Loading** — `.btn.is-busy` is a spinner that blocks pointer events. It is
  defined but applied nowhere: the app performs no async work, so there is
  nothing to await. Do not invent a loading state without a real request.
- **Reduced motion** — `@media(prefers-reduced-motion:reduce)` collapses all
  animation and transition durations and removes hover lifts.

## Motion

The last block of `src/index.css` (`/* Motion */`) is the only place animation is
declared. There is no animation library and no new dependency: everything is
CSS keyframes plus a handful of transitions. Every animation rule sits inside
`@media(prefers-reduced-motion:no-preference)`, so a visitor who asks their OS
for less motion gets a completely static page rather than a shorter animation.

Two keyframes carry the interaction language:

| Keyframe | Used for | Duration |
| --- | --- | --- |
| `kld-fade-up` | login card, KPI cards, company cards, panels | 420–500ms |
| `kld-scale-in` | brand seal, role menu, notification menu, dialogs | 170–550ms |
| `kld-sheet-in` | modals, rising from 6px | 260ms |
| `kld-drawer-in` | side drawer, from the right | 300ms |
| `kld-grow-x` | dashboard bars, progress meters, drawn left to right | 620ms |
| `kld-fade` | modal backdrop | 200ms |

Staggering is done with plain `animation-delay` on `nth-child`, capped at five
steps so a long list never feels slow: KPI and company cards step by 55ms, the
four dashboard bars by 80ms. The bars are children 2–5 of their `.panel` (the
heading is child 1), which is why the delays target `nth-child(3..5)`.

Micro-transitions reuse the `--ease` token: buttons press down 1px, icon buttons
lift 1px on hover, sidebar icons nudge 2px towards the label, the toggle knob
slides, and bars/meters grow from the left with `transform:scaleX`.

**There is deliberately no page-transition animation.** Two versions were tried
and both were removed: animating `.content` (up to ~4000px tall) and animating
its children. Under software rasterisation — headless/CI, and any machine
without GPU compositing — either one reproducibly crashed the renderer during
rapid tab switching. A fade on a full page is not worth a crash risk, so page
changes are instant and the motion stays on small, independent elements.

Measured on the production build: cumulative layout shift during entry
animations is `0.00004`, because every animation uses only `opacity` and
`transform`.

## Known limitations

These are real and current. They are documented rather than hidden.

### Functionality

1. **File storage is in the database, which does not scale.** Uploaded scans are
   stored as bytes in a `StoredFile` collection, capped at 10 MB and limited to
   PDF, PNG and JPEG. That is enough for a class-sized demo and needs no bucket or
   credentials, but it is not how a real deployment should store documents: the
   right shape is object storage with only a key in the database. There is also no
   virus scanning, and the 10 MB limit exists because the bytes travel base64 in
   the JSON body rather than as a multipart stream.
2. **No email.** Rejecting a document writes the remark and the audit row, but no
   message is sent. "Reject & notify" notifies nobody outside the app.
3. **One button with no handler:** "Forgot password?" — it explains that password
   reset is not wired up. Everything else that used to be dead now works:
   - Requirement downloads stream the stored document back, and the coordinator's
     review dialog shows the real scan rather than a mock sheet.
   - Document templates download as generated PDFs, and the LOI compiles from the
     fields on screen.
   - The batch generator lists genuinely eligible students and produces a real
     endorsement or certificate PDF.
   - The audit report exports as CSV, honouring the search box.
   - Post-OJT deliverables **can** be reviewed: the queue selects every row with
     status `Pending Review` regardless of phase.
4. **Search boxes on some screens filter client-side only.** Companies, the
   verification queue and the deployment tracker filter the loaded rows in the
   browser; `/api/companies` accepts `?q=` but the UI does not call it per
   keystroke. Correct, just not server-side.
5. **Dates.** Seed data uses May 2025 dates and a fixed certificate completion
   date, so a demo taken today shows old dates. Nothing is fabricated as "today",
   but nothing tracks the clock either.
6. **Retention and immutability are not enforced.** The audit trail is a real log
   written by the API, but there is no retention period, no append-only
   guarantee and no key management. The UI says "Live records" rather than
   repeating RA 10173 / ISO 15489-1 certification claims.
7. **Print output is limited to the certificate** and is not a controlled
   document: no signing and no server-side archived copy.
8. **The mark for "demo access"** signs in with the seeded accounts. Real
   credentials work too; the demo buttons exist so the app can be shown without
   handing out an account.

### Technical
9. **The front end has no tests.** The API has 30 (`cd server && npm test`,
   in-memory MongoDB, no database needed). There is no linter and no CI gate
   beyond install + build.
10. **No routing.** The URL never changes and there is no deep-linking or
    back-button support. A refresh now keeps you signed in (the session cookie
    is restored through `/api/auth/me`), but it always returns you to the first
    screen of the portal.
11. **Third-party CSS — resolved.** Fonts are self-hosted (`src/fonts.css` + `public/fonts/`), so there is no render-blocking request to Google. The app now issues zero third-party requests.
12. **CSS duplication.** Two `@media print` blocks (lines ~56 and ~120), two `max-width:700px` blocks (54, 55) and two `max-width:800px` blocks (52, 118); the later one silently wins.
13. **Dead font declaration — resolved.** `:root` now names `'Manrope'`, the font that is actually loaded.
14. **Dead config field.** `accessibility.ignoreReducedMotion` in `.figma/make/site.json` is not read by any code.
15. **Git LFS coverage is broader than the repo needs** (100 patterns for one PNG). Safe today because the tracked file is committed normally, but a future binary commit will create LFS pointers that break builds in environments without LFS.
16. **Repository `README.md` is stale**: it states that every push to `main` deploys via `deploy.yml`, which is only true when the Pages source is set to GitHub Actions (see [Deployment](#deployment)).
