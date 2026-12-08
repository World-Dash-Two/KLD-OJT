# KLD Intern Portal (KLD-OJT)

A web portal for the BS Psychology practicum at Kolehiyo ng Lungsod ng Dasmariñas (KLD). It gives students one place to pick a host company, prepare their Letter of Intent, and track requirement submissions, and gives the OJT coordinator a desk for verifying documents, monitoring 400-hour deployment progress, and issuing endorsements and Certificates of Completion.

Live site: https://world-dash-two.github.io/KLD-OJT/

## Current status

This is still a front-end prototype. There is no backend, database, or login server yet. All records come from `src/data/mockData.ts` and React state, so anything you change (reserved slots, re-uploaded files, approvals, issued certificates) resets when you refresh the page.

To look around, open the login page and use the **Student** or **Coordinator** buttons under **Demo Access**. You can also switch between screens using the role menu in the header. The sign-in form only checks that the email ends in `@kld.edu.ph`; it does not authenticate a real account.

## Requirements

- Node.js 22 (`>=22 <23`)
- pnpm 10.34.3

Both are pinned in `.mise.toml` and `package.json`. If you use [mise](https://mise.jdx.dev/), run `mise install` in the project folder. Otherwise, with Node 22 installed:

```bash
corepack enable
# or: npm install -g pnpm@10.34.3
```

## Running locally

```bash
pnpm install
pnpm dev
```

Vite runs on http://localhost:8443 by default (port `8443` is fixed in `vite.config.ts`). To use another port:

```bash
PORT=5173 pnpm dev
```

## Useful commands

```bash
pnpm typecheck      # run tsc --noEmit
pnpm build          # type-check, then output the production build to dist/
pnpm preview        # serve dist/ locally to check the production build
pnpm format         # format files with oxfmt
pnpm format:check   # check formatting without changing files
```

There is no automated test suite yet. Before pushing, at least run `pnpm build` and click through both the student and coordinator desks at desktop and mobile widths.

## Project structure

```text
src/
  admin/         Coordinator pages (dashboard, companies, verification queue,
                 deployment tracker, batch generator, COC issuance, audit logs)
  student/       Student pages (company selection, templates & LOI, requirement uploads)
  portals/       Login screen
  components/    Shared layout, role switcher, icons, badges, and feedback notices
  data/          Mock records used by both desks
  hooks/         Dialog open/close and keyboard handling
  lib/           Document display helpers
  App.tsx        Top-level role state and actions shared across desks
  types.ts       Shared TypeScript types
  index.css      Base styles, layout, and responsive rules
  fonts.css      Self-hosted Manrope and Newsreader @font-face rules
public/          Static files (KLD seal, campus photos, fonts, _headers, _redirects)
```

When referencing files in `public/` from code, prefix them with `import.meta.env.BASE_URL` (for example `` `${import.meta.env.BASE_URL}kld-seal.png` ``). A bare `/kld-seal.png` works locally but breaks on GitHub Pages, where the site lives under `/KLD-OJT/`.

## Working on features

- `main` is the shared branch and deploys automatically. Do day-to-day work on your own branch (for example `ong` or `chua`) and keep it updated from `main` before opening a pull request.
- `pnpm build` runs TypeScript first, so type errors will fail CI.
- When merging a pull request into `main`, use a regular merge commit rather than squash merge so each teammate's commits stay credited to their GitHub account on the Contributors page.

## Deployment

Pushes to `main` run `.github/workflows/deploy.yml`:

1. Installs dependencies with `pnpm install --frozen-lockfile` on Node 22.
2. Builds with `GITHUB_PAGES=true`, which sets Vite's `base` to `/KLD-OJT/`.
3. Deploys `dist/` to GitHub Pages when the repository's Pages source is set to **GitHub Actions** (the current setup).

All GitHub Actions are pinned to full commit SHAs.

GitHub Pages cannot send custom HTTP response headers, so the Content Security Policy is injected as a `<meta>` tag in `vite.config.ts`. For a host that supports real headers, `netlify.toml`, `public/_headers`, and `public/_redirects` are already included, and the optional `deploy-netlify` job runs once `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` are added as repository secrets. Remember to update the CSP `connect-src` in all of those places if an external API is added later.

## More docs

- [DOCUMENTATION.md](./DOCUMENTATION.md) - page behavior, file responsibilities, configuration, and known limitations
- [SECURITY.md](./SECURITY.md) - security measures, limitations, and how to report an issue
- [FINAL_AUDIT.md](./FINAL_AUDIT.md) - latest production-readiness audit notes

## Putting it online

`DEPLOY_VERCEL.md` sets up a public address that actually works: Vercel runs the
Express API and serves the built front end, MongoDB Atlas holds the data, and
every push to `main` redeploys. GitHub Pages cannot do this — it only serves
files, so the login screen there has no server to talk to.
