# Where the project stands

Written 6 December 2026. Everything below was verified by running it, not by
reading the code.

## Branches

`main` and `chua` are identical at `217c474` and both pushed to
`github.com/World-Dash-Two/KLD-OJT`. Nothing is uncommitted.

```
main = chua = 217c474  rename Practicum Desk to KLD Intern Portal
```

## The three ways to run it

| Goal | Command | Persists? |
| --- | --- | --- |
| Just look at it, no accounts needed | `cd server && npm run demo` then `npm run dev` in a second window | no — in-memory |
| Real database (your Atlas cluster) | `cd server && npm start` then `npm run dev` | **yes** |
| Public link | https://world-dash-two.github.io/KLD-OJT/ | design only, cannot sign in |

The front end needs `VITE_API_URL` set, or the page's own security policy blocks
the request:

```powershell
cd $HOME\KLD-OJT; $env:VITE_API_URL="http://localhost:4000"; npm run dev
```

## Sign-in accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | maria.santos@kld.edu.ph | Student#2025 |
| Coordinator | coordinator@kld.edu.ph | Coordinator#2025 |

Four more students share `Student#2025`: juan.reyes@, andrea.cruz@, kyle.mercado@,
bea.dizon@ (all `@kld.edu.ph`).

## Your Windows setup, already done

- `.env` in `server/` holds a plain `mongodb://` URI listing all three Atlas
  shards, written by `npm run fix-uri`. Your network blocks the SRV DNS lookup
  that a `mongodb+srv://` string needs, which is why it looks unusual.
- Atlas holds the seeded data: 6 users, 5 companies, 55 requirement rows.
- `npm run check-db` prints the database name and collection counts without ever
  printing the password.

## What works

- Real email/password auth, bcrypt cost 12, httpOnly session cookie, role checks.
- Requirement uploads store the **actual bytes** (PDF, PNG, JPEG, 10 MB cap,
  checked by file signature, not just the extension) and download them back.
- The coordinator sees the real scan inside the review dialog.
- Approving or rejecting writes to the database and to the audit log.
- Batch generator produces real endorsement and certificate PDFs.
- Audit report exports as CSV, honouring the search box.
- **KLD's four official forms are generated from the office's own templates**
  (`server/src/documents/`), not from a generic letterhead: Letter of Intent,
  Endorsement for Internship, Memorandum of Agreement (all sixteen articles plus
  the notarial acknowledgment) and Letter of Introduction / Intent for
  Collaboration. Names, dates, hours, program, section and the host-partner
  officer are filled from the database; whatever the database does not hold prints
  as a `____________` blank rather than being invented.
- The student generates only their own Letter of Intent; the three institutional
  instruments are coordinator-only, because a student who could generate an
  endorsement or an MoA would have a forgery path.
- A coordinator can download a draft or *issue* a document. Issuing freezes the
  exact PDF bytes against the student in `IssuedDocument`, so a later profile edit
  cannot change what the host partner received, and the download is served from
  the frozen copy.
- Company slot reservation is atomic (5 concurrent requests, 1 gets the slot).
- 38 API tests pass: `cd server && npm test`.

## What is honestly still missing

1. **The GitHub Pages link cannot sign anyone in**, and never will: Pages serves
   static files and the system needs a Node process. `DEPLOY_VERCEL.md` is the
   working alternative — Vercel runs the API and serves the pages from one origin,
   with Atlas holding the data. On that deployment uploads are capped at 3 MB
   because Vercel refuses a request body over 4.5 MB. Signing in on Pages returns `405` — which
   is GitHub refusing the POST, not a wrong password. Fixing this means deploying
   `server/` to a host such as Render and pointing the site at it.
2. **No email.** "Reject & notify" notifies nobody outside the app. Password reset
   is therefore also unimplemented.
3. **Files live in MongoDB**, which is fine for a class demo and wrong for real
   volume — object storage is the right shape.
4. **The public Pages link still cannot sign anyone in** — unrelated to the above.
   Run the whole system from one address with `npm run demo:all` in `server/`
   after `npm run build`: the Express server then serves the built front end, so
   the app, the API and the session cookie share one origin.
5. **Some fields on the forms are genuinely blank.** The Dean's signature line on
   the endorsement and the introduction letter, the optional centre/department
   line, and the notary's "competent evidence of identity" column are filled in by
   hand on the real form — the system prints the rule, not a made-up name.
6. **The MoA is marked DRAFT in the source document** ("for review by the Office of
   the President and legal counsel"). The generated file reproduces the sixteen
   articles faithfully but the wording still needs that legal sign-off before it is
   executed. The screen says so.
7. **Seed dates** are January–April 2026 for the placed students, with a May 2025
   completion date on Maria's record from the original prototype.
8. **No retention policy or immutability** on the audit trail.
9. **The front end has no automated tests.** The API does.

## Things that will bite you again

- **`npm run seed` only works from `server/`**, not the repo root.
- **Ports:** the API is 4000, the front end 5173. `vite.config.ts` reads
  `VITE_PORT`, not `PORT`, precisely so the two cannot collide. If the site opens
  on 8443, something is still holding the old process.
- **Editing `.env`:** Notepad may save `.env.txt`. Check with `dir .env*`.
- **`check-db` printing `Database: ?`** was a bug, now fixed; the name comes out of
  multi-host URIs properly.
- **`chua`'s CI run shows red.** The build and upload succeed; only the deploy job
  is refused, because GitHub Pages allows deployments from the default branch
  (`main`) only. It is cosmetic — `main` deploys the same commit.
- **Clearing the workspace:** stale `/tmp/mongo-mem-*` directories make the test
  suite fail with a mongod invariant error. `rm -rf /tmp/mongo-mem-*` fixes it.
