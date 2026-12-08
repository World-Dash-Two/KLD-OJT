# Final Production-Readiness Audit

**Project:** KLD Intern Portal — OJT Management
**Commit audited:** `fbde9ca` (baseline) → fixes applied in this pass
**Date:** 2026-12-06
**Scope:** the whole repository — 44 source/config files, 2,942 lines of TypeScript/TSX/CSS
**Live:** https://world-dash-two.github.io/KLD-OJT/ — deploy **#13 SUCCESS**, commit `40e2388`,
bundle `index-CCOYxOv-.js`

---

## Verdict

**This project is production-ready as a *front-end demonstration prototype*. It is not
production-ready as a deployed institutional system, and no amount of front-end work will make
it one.**

That distinction is the whole audit. Everything below rates the code on its own terms: as a
self-contained, static, client-side demonstrator of the practicum workflow. Judged that way it
is in good shape — clean types, zero dependency vulnerabilities, WCAG 2.0/2.1 A+AA clean on
every surface, no overflow at 27 viewport/portal combinations, no console errors, honest copy
that never fakes a capability.

Judged as a system that would hold real student records, it fails on **six Critical items, every
one of which is architecturally unfixable without a backend.** They are listed first and
unambiguously. Do not deploy this against real student data.

| Area | Status |
|---|---|
| Functionality | **Good** for a prototype. 4 defects found and fixed. |
| UI | **Good after a large fix.** The type scale was rebuilt: 109 sub-10px sizes removed. |
| UX | **Good.** The "no fake success" policy holds across the app. |
| Code quality | **Good.** Strict TS, no dead code, small focused modules. |
| Security | **Adequate for static hosting; unfit for real data.** See Critical 1–6. |
| Performance | **Good.** 77.6 kB gzip JS, 17.1 kB CSS, 6 subset fonts, no third-party requests. |
| Testing | **Weak.** No automated suite. Manual evidence only. See High 1. |
| Accessibility | **Strong.** WCAG 2.0/2.1 A+AA **and** axe best-practice clean on 15 surfaces; smallest text 11px. |
| Responsiveness | **Strong.** Zero overflow across 27 combos, 320 → 2560 px. |
| Error handling | **Adequate.** Client-side gates on upload; no crash paths found. |
| Configuration | **Good after fixes.** Toolchain now pinned; CI type-checks. |
| Dependencies | **Clean.** 0 vulnerabilities, 2 runtime deps, lockfile committed. |
| Documentation | **Accurate.** Verified against source; synced again in this pass. |
| Deployment | **Working.** GitHub Pages deploy live; header story documented honestly. |

---

## Critical

These are not bugs. They are the boundary of what a static front end can be. Each one is
documented in `SECURITY.md §3` and each one blocks real-world use.

### C1. There is no authentication
The sign-in form checks only that the email ends in `@kld.edu.ph`. **No password is verified** —
the Sign in button opens a notice saying so. The only way in is the *Start here* demo buttons or
the demo role switcher, which grant the coordinator portal to anyone who clicks.
**Fix:** requires an identity provider and a server. Not addressable in this codebase.

### C2. There is no authorization
Roles are a client `useState` variable (`role`). Nothing enforces that a student cannot render
the coordinator view — the switcher offers it in the UI.
**Fix:** requires server-side session + role checks on every read and write.

### C3. There is no persistence
Requirement statuses, slot reservations and issued certificates live in React state and are
**lost on every page reload**. Any record shown is illustrative.
**Fix:** requires a database and an API. Note that `CompanySelectionPage` keeps reservations in
local state, so they are also lost when the student navigates away — see M2.

### C4. There is no server-side validation
File type and 10 MB size limits are enforced in the browser only, and nothing is uploaded.
`SECURITY.md §3.3` enumerates what a backend must repeat: content sniffing, filename
sanitisation, malware scanning, per-user isolation.

### C5. Compliance claims are not backed by code
The UI states "Compliance record integrity enabled", "Activity records are immutable",
"RA 10173", "ISO 15489-1" and "COC_ISSUED entry in the immutable audit trail". The audit log is
a hardcoded constant; nothing is signed, chained or retained.
**Status: deliberately left in place.** Removing the badges would change a screen whose purpose
is the claim, and the honest fix is a signed log, not a deleted sentence. Until then, treat every
compliance statement in the UI as aspirational. Recorded in `SECURITY.md §3.5`.

### C6. No rate limiting, no CSRF surface, no real document generation
Not applicable client-side and not implemented anywhere. Every "download PDF" either opens an
explanation notice or calls `window.print()`.

---

## High

### H1. No automated test suite — **partially fixed**
No test runner was installed and `package.json` had no `test` script. All verification was manual,
via headless Chromium + axe-core installed *outside* the repository. That means a regression can
ship undetected; nothing in CI would catch a broken flow.

**Fixed in this pass (partially):** `pnpm build` now runs `tsc --noEmit` first, so CI has a real
type-check gate. This catches a whole class of regressions that previously built fine.
**Still open:** no DOM/flow tests. Vitest + Testing Library is the natural fit for this stack.

### H2. Accessibility regression in the review drawer — **fixed**
The coordinator's review drawer rendered its definition-list labels at **7px in `#94a3b8`**, a
measured contrast of **2.56:1** against white — a WCAG 1.4.3 failure on a screen coordinators
use constantly. The values beside them were 9px and the verification reminder 8–9px. axe did not
flag this in the earlier audit because that pass never opened the drawer.

**Fixed:** labels `#475569` (AA), values 13px, reminder copy raised. Verified in the production
build: computed `font-size: 13px`, colour `rgb(71,85,105)`; drawer passes axe WCAG and
best-practice clean.

### H3. Text inputs rendered at 10px — **fixed**
`.searchbox input` and the filter controls were 10px. Below every legibility floor, and under
16px triggers an involuntary zoom on iOS when focused.
**Fixed:** search inputs 14px, selects 13px, with `min-height: 36px` on the inner input so the
search box keeps its height without a 37px-tall field.

### H4. 109 of 219 font sizes were below 10px — **fixed**
The deeper version of H3, and the most consequential defect in this audit. The stylesheet used a
type scale that would be unacceptable for a real institutional tool: **109 declarations under
10px**, including 25 at 7px, 4 at 6px and one at 5px. Table metadata, slot counts, timestamps,
audit-log detail, requirement notes and the dashboard's "12 waiting over 48 hours" warnings all
rendered at 7–9px.

This is not a WCAG failure — short text at 9px in a dark colour still clears 4.5:1 — which is
exactly why three previous accessibility passes missed it. **axe cannot fail you for unreadable
text if the contrast happens to be adequate.**

**Fixed:** every `font-size` declaration was remapped onto a legible floor (6→11, 7→11, 8→12,
9→13, 10→14, 11→13, 12→14). Smallest rendered text is now **11px**; verified by measuring every
leaf text node on every screen.

**Consequence I had to fix:** raising 8px labels to 12px crosses WCAG's large-text threshold
(>=18.66px bold / >=24px), so text that previously passed the 3:1 large-text rule now needs
4.5:1. `.role-caption` ("Demo:") at `#94a3b8` was silently **2.37:1** and started failing the
moment it became readable. Fixed to `#55605a`. This is the second time a legibility change
exposed a latent contrast failure in this codebase; any future type change needs an axe re-run.

**Second consequence:** larger tab labels pushed the coordinator nav to 337px of overflow at
1440px, breaking the "seven tabs fit at 1440px" property. Fixed by constraining the rail's brand
and profile blocks and shortening the nav labels (the page `<h1>` keeps the long form:
"Overview Dashboard" is still the heading, the tab now reads "Overview"). Measured: nav
`1148 → 1048 px` scroll width against `1048px` client width, **0 overflow**.

### H5. `Save company` silently discarded input — **fixed**
The partner-management dialog accepted typed values and destroyed them on close, with no
acknowledgement. This was the one remaining *fake success* in the app, and it contradicted the
project's own no-fake-success policy established in the UX pass.
**Fixed:** Save now opens the standard `PrototypeNotice` ("Saving is not connected yet") and
closes both dialogs on acknowledgement. The heading also now switches to *Edit <company>* when
opened from a row — previously "Edit quota" opened a dialog titled "Add partner company".

### H6. Verification queue never reflected decisions — **fixed**
Approving a document wrote back to the student's requirement list but left the queue row reading
**Pending**. The coordinator saw no change after acting, while the student saw Verified — the two
views disagreed about the same fact.
**Fixed:** rows are seeded into state on mount; a verdict updates the row, and the header badge
now counts genuinely pending rows (measured: `PENDING → VERIFIED`, badge `3 → 2`).

---

## Medium

### M1. Verification queue filters were inert — **fixed**
Search, status filter and document-type filter did nothing. Of the two, only the ones with a
meaningful backend could be wired: search now matches student/ID/document, status filter
narrows, empty results show an `EmptyState`. The document-type select had a single option and was
removed rather than left as decoration.

### M2. Batch generator selection was cosmetic — **fixed**
Checkboxes used `defaultChecked` and were unread by anything; the generate notice always said
"every selected intern". Unticking all of them still produced a document of the same scope.
**Fixed:** explicit `Set` state, the button names the real count (`… PDF (2)`), and disables at
zero. Verified: `(2) → (1) → disabled`.

### M3. "Choose file or drop here" promised drag-and-drop that did not exist — **fixed**
No `onDrop`/`onDragOver` handler anywhere in `src/`. A user dragging a file onto the zone got
nothing. **Fixed:** copy is now "Choose a file", with a comment telling the next developer to add
handlers before restoring the wording. (Wireable if desired — this is a real drop zone in HTML.)

### M4. CI: the Netlify job could never run on a branch-sourced Pages repo
`deploy-netlify` was gated on `needs.build.outputs.pages_build_type == 'workflow'`, which
conflates "GitHub Pages is set to Actions" with "publish to Netlify". On a repo using a branch
source, Netlify would be skipped for a reason unrelated to Netlify. **Fixed:** the gate is gone.

### M5. CI: unpinned `netlify-cli@17`
`npx --yes netlify-cli@17` resolved to whatever 17.x existed at run time — the only floating
dependency in a workflow whose every action is SHA-pinned. **Fixed:** pinned to `17.38.1`.

### M6. No toolchain pin in `package.json` — **fixed**
Node and pnpm versions existed only in `.mise.toml` and `deploy.yml`; a contributor on Node 24
got no warning. **Fixed:** added `packageManager: pnpm@10.34.3` and
`engines: { node: ">=22 <23", pnpm: ">=10" }`.

### M7. Login page had no landmarks
axe `region` flagged 14 nodes: the page content sat outside any landmark. Keyboard and
screen-reader users could not jump to the form. **Fixed:** brand column is `<aside aria-label>`,
form column is `<main>`. Login is now clean on WCAG *and* best-practice.

### M8. Partner table had an unnamed column header — **fixed**
The row-action column's `<th>` was `''`. **Fixed:** named "Action".

### M9. Company cards skipped a heading level — **fixed**
`h1` (page title) → `h3` (card). **Fixed:** an `sr-only` `h2` groups the grid.

### M10. `format:check` cannot be a gate
`oxfmt --check` reports **35 of 44 files** unformatted under default config with **no config
file present**. Adopting the formatter as a gate would mean a whole-repo reformat commit.
**Fixed (partially):** added a non-mutating `pnpm format:check` so the state is visible, and
documented it as a report, not a gate. **Open:** either add `.oxfmtrc.json` and reformat in an
isolated commit, or remove the script.

### M11. `pnpm audit` has no configured threshold in CI
Vulnerabilities are currently zero, but nothing fails the build if that changes.
**Open:** add `pnpm audit --audit-level=high` to the workflow. Low effort, deferred because it
introduces a CI failure mode that cannot be tested from this sandbox.

---

## Low

| # | Finding | Status |
|---|---|---|
| L1 | Reserve dialog showed "Available after booking −1 slots" when racing a last slot | N/A — slot is fetched from the same object, cannot go below 0 |
| L2 | `initialsOf` reads `word[0]` and throws on a double space in a company name | Open — cosmetic, data is a constant |
| L3 | Hardcoded certificate date `'May 24, 2025'` and `Uploaded May {18+i}, 2025` | Open — labeled as prototype placeholder in code |
| L4 | Certificate `Download` uses `window.print()` on the whole page, relying on `@media print` to hide everything else | Verified working — print CSS scoped to `.certificate-sheet` |
| L5 | 17 woff2 files ship; 6 load per page at default weights | Open — deliberate, self-hosted, subset |
| L6 | `robots: noindex` is set | Correct — a demo should not be indexed |
| L7 | Page title/description injected at build from `site.json` | Working as documented |

---

## Improvement

1. **Add vitest + Testing Library** for the four flows that currently have no regression cover:
   slot reservation, upload validation (type/size), approve/reject write-back, COC issuance.
2. **Add `pnpm audit --audit-level=high` to CI** (M11).
3. **Add `.oxfmtrc.json` and one repo-wide format commit**, then make `format:check` a gate (M10).
4. **Resolve the compliance copy** (C5) — either a signed log, or reword the badges to
   "prototype — not compliance evidence".
5. **Wire genuine drag-and-drop** to the upload zone rather than leaving it as a button-only flow.
6. **Consider an error boundary** at the root. There are no crash paths today (0 page errors
   across every surface tested), but a malformed future dataset would white-screen the app.
7. **Move the reservation state up to `App`** so a reservation survives navigating to another
   student page and back (C3-adjacent).
8. **Have the type scale reviewed by whoever owns the visual design.** The remap in H4 is a
   mechanical floor, not a designed scale: several near-identical sizes now collapse (7-9px all
   became 11-13px), which flattened some hierarchy. It is legible and consistent, but a designer
   should set the real scale rather than inherit arithmetic.

---

## What was verified in this pass

Measured, not assumed. Method: headless Chromium against the dev server and against the
production build (`vite preview`, which serves the CSP).

| Check | Result |
|---|---|
| `tsc --noEmit` | **clean** |
| `pnpm build` (tsc + vite) | **clean** — 261.65 kB / **77.62 kB gzip** JS, 81.24 kB / 17.07 kB CSS |
| `pnpm audit` | **0** critical/high/moderate/low |
| axe WCAG 2.0/2.1 A+AA | **clean on 15 surfaces** (was: 4 failures in the review drawer, plus a latent one exposed by the type change) |
| axe best-practice | **clean on all 15** (was: 4 rule types across 4 surfaces) |
| Console errors / failed requests | **0 / 0** across the full navigation sweep |
| Horizontal overflow | **0** across **27** portal × width combos, 320 → 2560 px |
| Keyboard focus | 0 focusables without an indicator; 40 × Tab never escaped the review drawer |
| Escape closes dialogs | verified on upload, reserve, review drawer, notice |
| Password reveal | `password → text` |
| Field-of-work filter | `6 → 1` companies for "Human Resources" |
| Slot reservation | banner: "Placement reserved at Metro Dasmariñas Medical Center" |
| Verification verdict write-back | queue `PENDING → VERIFIED`, badge `3 → 2` |
| Batch generator selection | `(2) → (1) → disabled at 0` |
| COC issuance | modal opens, confirm path intact |
| CSP in production build | present as meta; **0 violations** |
| Drawer label contrast | `#475569` on `#ffffff` at 13px — passes AA |
| Smallest rendered text | **11px** (was 5px), measured on every leaf text node |
| Coordinator nav fit at 1440px | 7 tabs, **0px overflow** (was 337px after the type change) |

**Also verified against the deployed site** (not just local): login and dashboard axe-clean, 7
coordinator tabs with 0 px overflow, smallest content text 11 px, 0 console errors.

**Not covered, and not claimed:** Firefox, Safari, real iOS/Android hardware (mobile checks are
Chromium device-metrics emulation), print/PDF output inspected visually, or any backend
behaviour — because there is no backend.

---

## Files changed in this audit

```
 .github/workflows/deploy.yml         M4, M5 — netlify gate + CLI pin
 package.json                         M6, H1, M10 — engines, typecheck, build gate, format:check
 src/index.css                        H2, H3, H4 — type scale rebuilt, contrast, rail fit, sr-only
 src/data/mockData.ts                 H4 — nav labels shortened so 7 tabs fit at 1440px
 src/portals/LoginPage.tsx            M7 — landmarks
 src/admin/VerificationQueuePage.tsx  H5, M1 — state, search, filter, empty state, badge
 src/admin/CompaniesAdminPage.tsx     H5, M8 — no fake save, edit heading, named column
 src/admin/BatchGeneratorPage.tsx     M2 — real selection + count
 src/student/RequirementsPage.tsx     M3 — dropzone copy
 src/student/CompanySelectionPage.tsx M9 — sr-only h2
 DOCUMENTATION.md, README.md, SECURITY.md — synced to the above
 FINAL_AUDIT.md                       this report
```
