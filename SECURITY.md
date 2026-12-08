# Security Policy — KLD Intern Portal (KLD-OJT)

This document records the security posture of this repository: what is implemented, what is
deliberately absent, what was audited, and how to report a problem.

**Read this first:** KLD-OJT is a **front-end prototype with no backend, no authentication and
no persistence**. It must not be given real student records. See
[Known limitations](#known-limitations) for the full list.

---

## 1. Architecture and trust boundaries

| Layer | Present? | Notes |
|---|---|---|
| Static front end (React/Vite) | ✅ | Runs entirely in the browser |
| Backend / API | ❌ | No server code, no endpoints |
| Database | ❌ | No schema, no persistence |
| Authentication service | ❌ | Sign-in is cosmetic |
| CI/CD | ✅ | GitHub Actions → GitHub Pages |

The only inbound attack surface is the static site itself plus the CI workflow. There are no
requests originating from the app: no `fetch`, `XMLHttpRequest`, `WebSocket` or form
submission exists anywhere in `src/`.

---

## 2. Security practices implemented

### 2.1 Content Security Policy

`vite.config.ts` (plugin `securityMetaTags`) injects a CSP `<meta http-equiv>` into the built
document. GitHub Pages cannot set response headers, so meta is the only delivery mechanism
available on this host.

```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
font-src 'self';
img-src 'self' data:;
connect-src 'self' https://www.googletagmanager.com;
object-src 'none';
base-uri 'self';
form-action 'self'
```

Verified enforced: injecting a remote script, a remote `fetch` and a remote image into the
built page produced `Refused to load …` violations for all three.

Fonts and login imagery are self-hosted (`public/`), so no external font, style or image origin
is allowed either. The seal and campus photo load under `img-src 'self'`; no `https:` image
origin was added to the policy. `googletagmanager.com`
remains in `connect-src` only for the optional analytics ID in `site.json`; no ID is
configured, so nothing is ever requested. Remove that origin if analytics is never enabled.

**Honest weakness:** `script-src 'unsafe-inline'` is required by the Figma Make runtime and the
dev-mode bootstrapping, so the policy does *not* protect against inline script injection. It
does block remote origins for script, style, font, frame, connect and object, and blocks
`<base>` hijacking. Nonces would be the fix once those runtime constraints are gone.

**Historical note worth keeping:** when fonts were loaded from Google, `connect-src` had to
include `fonts.googleapis.com` because Chromium applies `connect-src` to stylesheet requests
made by CSS `@import`. Omitting it silently broke web fonts, and the failure only appeared in
a production build because the CSP is meta-only and absent in dev. Self-hosting removed the
dependency entirely.

### 2.2 No injection sinks

Confirmed by scanning all of `src/`:

- No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`
- No `eval`, `new Function`, or string-form `setTimeout`
- No `javascript:` URLs, no dynamic `href`/`src` from user input
- No `window.open`, no `location.assign/replace`

All text (including the Letter of Intent builder and certificate fields) is rendered through
React's default escaping. A payload typed into the LOI body renders as literal text.

### 2.3 No secrets in the repository

- No credentials, API keys, tokens or private keys in the working tree or in any commit
  (scanned full history for AWS/GitHub/OpenAI/Slack token patterns and private-key headers).
- No `.env` file is read by the app; `src/` contains no `import.meta.env.*` usage at all.
- No analytics ID is configured (`analytics.googleAnalyticsId` is unset in
  `.figma/make/site.json`).

### 2.4 No browser storage of sensitive data

No `localStorage`, `sessionStorage`, IndexedDB, or `document.cookie` usage. Nothing is
persisted client-side, so there is no cached PII to exfiltrate and no token to steal.

### 2.5 Least-privilege CI

`.github/workflows/deploy.yml`:

- `permissions: contents: read`, `pages: write`, `id-token: write` — no write access to repo contents
- Triggered only by `push` to `main` and `workflow_dispatch` — no `pull_request_target`,
  `workflow_run` or `issue_comment` triggers, so fork PRs cannot execute workflow code
- No untrusted expression is interpolated into a `run:` shell block (`github.repository` is
  a server-provided `owner/name`, never attacker-controlled)
- `GITHUB_TOKEN` is passed as an HTTP header via `secrets`, never echoed to logs

### 2.6 Supply chain

- **`pnpm audit`: 0 vulnerabilities** across 105 dependencies (info/low/moderate/high/critical
  all zero at time of audit).
- Only two runtime dependencies (`react`, `react-dom`), which minimises supply-chain exposure.
- `pnpm install --frozen-lockfile` in CI, so the lockfile is authoritative.
- Production builds emit **no source maps** (`sourcemap: false` unless mode is development),
  so the deployed bundle carries no original source.

### 2.7 No information leakage or debug output

- No `console.*` calls anywhere in `src/`.
- The built `index.html` contains no comments, no internal paths and no verbose errors.
- React error overlays are dev-only and never ship in the production bundle.

### 2.8 Input handling

- **Email field:** the only validated input. Domain-checked against `@kld.edu.ph` with an
  `aria-invalid` + `aria-describedby` pairing. This is presentation only — see 3.1.
- **File picker (requirement re-upload):** restricted by extension (`.pdf`, `.png`, `.jpg`,
  `.jpeg`) **and** by size (10 MB), with the rejection surfaced to the user via a `role="alert"`
  message. The `accept` attribute alone is insufficient because drag-and-drop bypasses it.
- Text inputs (search boxes, LOI fields) are uncontrolled filters rendered through React; no
  value reaches a query, path, shell or SQL context.

### 2.9 Hardening of secret-bearing paths

`.gitignore` excludes `.env*`, `.envrc`, `*.pem`, `*.key`, `*.p12`, `*.pfx`. `.gitattributes`
marks the same patterns `-text` so they can never be routed through Git LFS, where a pointer
file would mask an accidental commit.

---

## 3. Known limitations

These are real, current, and intentionally documented rather than hidden.

### 3.1 Authentication is not implemented — **critical for any real deployment**
The sign-in screen performs no credential check. Pressing **Sign in** no longer pretends to
authenticate: it opens a notice explaining that no auth server exists. The **demo role
switcher still grants the coordinator portal to anyone**, and the *Start here* demo buttons
enter either portal without any check. There is no session, no token, no server. Treat the
entire app as public read/write of mock data.

The notice is honest disclosure, not a security control. It changes nothing about who can
reach the coordinator view.

### 3.2 Authorization is not implemented
No role enforcement exists anywhere. The `student` and `admin` views are chosen by a client
state variable (`role`). Nothing prevents a user from rendering the coordinator view.

### 3.3 No server-side validation
Every check in this app (email domain, file type, file size) runs in the browser and is
trivially bypassed. When a backend is added, all of it must be repeated server-side, plus:
filename sanitisation (filenames can contain `../` and header-breaking characters),
content-type sniffing on the uploaded bytes, malware scanning, and per-user storage isolation.

### 3.4 Client-side state is the "database"
Requirement statuses, slot reservations and issued certificates live in React state and reset
on every page load. Any record shown is illustrative, not authoritative.

### 3.5 Compliance claims are not backed by code
The UI states "Compliance record integrity enabled", "Activity records are immutable",
"RA 10173", "ISO 15489-1" and the "Protected under RA 10173 Data Privacy Act" footer. The audit
log is a hardcoded constant and nothing is signed, chained or retained. **Do not present
certificates or audit output from this build as institutional or data-privacy-compliant
records.**

This copy was left in place deliberately: removing the badges would be a visual change to a
screen whose whole purpose is the claim, and the honest fix is a backend with a real signed
log, not deleting the sentence. Until then, treat every compliance statement in the UI as
aspirational.

### 3.6 No rate limiting
Not applicable client-side, and not implemented anywhere. A future API must rate-limit login,
upload and certificate issuance.

### 3.7 CSRF / SQLi / command injection / path traversal / deserialization — not applicable
There are no forms that submit to a server, no SQL, no shell execution, no filesystem access
and no deserialization. These categories become relevant only when a backend exists; see 3.3
for the requirements that will apply.

### 3.8 Referrer policy is meta-only
`<meta name="referrer" content="no-referrer">` is injected, but a meta referrer policy cannot
override a `Referrer-Policy` set by a host that ignores meta. GitHub Pages sets no such header
today, so the meta tag is effective in practice.

### 3.9 Security headers on the current host (partially mitigated)
GitHub Pages cannot send response headers, so the **live GitHub Pages site** still lacks
`X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy` and a CSP *header*
(`frame-ancestors` is ignored in meta CSP, so clickjacking protection remains absent there).

A header configuration now ships in the repository for hosts that support it:

- `netlify.toml` — full header set plus `frame-ancestors 'none'`, immutable asset caching
- `public/_headers` — the same policy in the Cloudflare Pages / `_headers` convention
- `public/_redirects` and a `netlify.toml` redirect — serve the app shell for unknown paths

GitHub Pages *was* set to a branch source (`gh-pages`) for most of this project's life, so every
push to `main` built and verified but never published. It is now set to **GitHub Actions**.

`.github/workflows/deploy.yml` gains an optional `deploy-netlify` job that runs **only** when
the `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` repository secrets are set; otherwise it logs a
notice and is skipped. Deploying there closes this gap. Until then, treat the GitHub Pages
deployment as having no clickjacking or MIME-sniffing protection.

### 3.10 Third-party font request — resolved
Fonts are now self-hosted. `src/fonts.css` declares `@font-face` rules pointing at
`/fonts/*.woff2` under `public/`, limited to the latin and latin-ext subsets (16 files,
~864 KB total, ~25 KB per face actually fetched). Verified: a page load now issues **zero**
third-party requests, and the CSP allows no external font or style origin.

The optional Google Analytics injection in `vite.config.ts` still references
`googletagmanager.com` in `connect-src`, but no analytics ID is configured, so nothing is
requested. Remove that origin if analytics is never enabled.

### 3.11 CI actions pinned to commit SHAs — resolved
All actions are pinned to full commit SHAs with the original tag kept as a trailing comment (`checkout@v5`, `setup-node@v5`, `pnpm/action-setup@v5`, `configure-pages@v6`, `upload-pages-artifact@v4`, `deploy-pages@v5`)
(`actions/checkout@fbc6f39…`), so a moved or compromised tag cannot execute new code in the
deploy job. Dependabot or Renovate is the usual way to keep these current.

### 3.12 The git history retains the commit that added this site's deploy workflow
No secrets are present, but history is immutable — any future secret committed by mistake must
be treated as leaked and rotated, not merely deleted.

### 3.13 AI / LLM prompt injection — not applicable
No AI model, inference call, prompt, or model provider is used anywhere in this codebase.

---

## 4. Environment variables

The application reads **no** environment variables and has **no required secrets**. Everything
below is optional and only affects build output or the local dev server. Never commit real
values; nothing here needs a secret to run.

| Variable | Required | Read by | Purpose |
|---|---|---|---|
| `PORT` | No | `vite.config.ts` | Dev/preview port. Default `8443`. |
| `FIGMA_DEV_SERVER_HOST` | No | `vite.config.ts` | Bind host. Default `0.0.0.0`. |
| `FIGMA_PUBLIC_URL` | No | `vite.config.ts` | Overrides Vite `base` for Figma hosting. |
| `GITHUB_PAGES` | No | `vite.config.ts` | `true` sets `base` to `/<repo>/` for Pages. |
| `GITHUB_REPOSITORY` | No | `vite.config.ts` | Repo name used to build the `base` path. Set by Actions. |
| `GITHUB_TOKEN` | CI only | `deploy.yml` | Reads the repo's Pages configuration. Provided automatically by GitHub; never stored in the repo. |
| `NETLIFY_AUTH_TOKEN` | Optional | `deploy.yml` | Enables the optional Netlify deploy (the only way to get real response headers). Store as a repository **secret**; never in a file. |
| `NETLIFY_SITE_ID` | Optional | `deploy.yml` | Netlify site to deploy to. Store as a repository secret. |

Non-secret site configuration lives in `.figma/make/site.json` (title, description, robots,
accessibility flags). It contains no credentials.

If a backend is added later, its secrets must go in environment variables or a secret manager
— never in `src/`, and never in a file matching `.gitignore`.

---

## 5. Reporting guidance

If you find a vulnerability:

1. **Do not open a public issue** and do not include exploit details in a PR.
2. Use GitHub's **private vulnerability reporting** on this repository
   (*Security → Report a vulnerability*), which creates a private advisory visible only to
   maintainers.
3. Alternatively, contact the maintainer of this repository directly through their GitHub
   profile rather than through a public channel.
4. Include: affected file or URL, reproduction steps, impact, and any suggested fix.

**Scope.** Please ensure you are testing against your own clone of this repository, not the
live GitHub Pages site. The deployed instance is a mock-data demo — it holds no real student
information, so demonstrating that "anyone can view the coordinator portal" or "state is lost
on reload" reflects documented design limits (3.1–3.4), not a new finding.

**What to expect.** This is a student/coursework prototype. Expect acknowledgment rather than
an SLA. Please allow reasonable time for a fix before public disclosure.

---

## 6. Change log of security-relevant changes

| Commit | Change |
|---|---|
| `980a376` | Added dialog focus handling on all modals; labelled all icon-only controls; raised text contrast to WCAG AA |
| `8e66710` | Added enforced CSP + `no-referrer` meta; file extension and 10 MB size validation on re-upload; hardened `.gitignore` / `.gitattributes`; added this document |
| `b632b5a` | Self-hosted Manrope/Newsreader (zero third-party requests), removing Google Fonts from the CSP; added `netlify.toml`, `public/_headers`, `public/_redirects` and an optional Netlify deploy job for real response headers; pinned all CI actions to commit SHAs; removed the dead `'Inter'` font declaration |
| `67739c2` | Focus visibility for every control (`:focus-visible` ring). Nine controls previously had `outline:0` with nothing replacing it, so keyboard focus was invisible — a WCAG 2.4.7 failure. Also added `prefers-reduced-motion` handling. |
| `c75f96d` | UX pass. Nineteen controls that did nothing now explain themselves or work. No new attack surface: the notices are static text, and the file-preview notice reports only a filename already rendered in the page. |
| *(login imagery)* | Replaced the drawn CSS crest with the official KLD seal and added the campus photograph as the login background. Both are local files served under `img-src 'self'`; the CSP is unchanged. The seal's white plate was keyed out with a measured circular alpha mask rather than a colour key, so the white lettering inside the seal stays opaque. |
| *(production audit)* | Build now runs `tsc --noEmit` first, so type errors fail CI. `engines` + `packageManager` pin Node 22 / pnpm 10.34.3. Pinned the Netlify CLI and stopped gating that job on GitHub Pages' source. Raised 7px labels and 10px inputs (review drawer, search and filter fields) to legible sizes with AA contrast. No security-relevant code changed. |
