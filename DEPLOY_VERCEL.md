# Putting the system online

> Looking for the walkthrough with every click spelled out? Use **STEP_BY_STEP.md** — this file is the shorter version.

This puts the whole thing — the pages, the API and the database — on a public
address, deploying itself from your GitHub repository every time you push.

Two services, and only one of them is GitHub:

| What | Where | Why |
|---|---|---|
| Your code | GitHub | already there; it stays the source of truth |
| The pages **and** the API | Vercel | it runs Node, so the server actually works |
| The data | MongoDB Atlas | survives restarts, invisible to the browser |

**GitHub Pages cannot do this.** It only hands out files. It cannot run the
Express server or hold a database connection, which is why that link shows the
login screen and then says the API is not there. That is not a bug to fix — it
is what Pages is.

---

## Before you start, three things

1. **Keep the existing database password, but keep it out of the repo.** It
   belongs in Vercel's environment settings only. See the note at the end of this
   section.
2. **Your Atlas cluster must accept Vercel's addresses.** Atlas → **SECURITY**
   → **Database & Network Access** → *Network Access* tab → **Add IP Address**
   → `0.0.0.0/0`.
   Vercel's servers do not have fixed addresses, so a narrow allowlist will
   refuse the connection. Say `Add current IP` as well if you also work locally.
3. **Check the database user's role.** Atlas → **SECURITY** → **Database &
   Network Access** → *Database Access* tab → the `kld_db` row → its Built-in Role should be *Read and write to any database*,
   not *Atlas admin*. With the password unchanged, this is what confines the
   damage if it ever leaks.
4. **Have the connection string ready.** Atlas → **DATABASE** → **Clusters** →
   **Connect** → **Drivers** → copy the string that looks like
   `mongodb+srv://kld_db:<password>@chuu.q8kxuen.mongodb.net/kld-practicum`.

   Note the database name before the `?` — it must say `kld-practicum`, not
   `?retryWrites`. If it is missing, add it:
   `.../kld-practicum?retryWrites=true&w=majority`

### A note on the password

It is staying as it is, which is acceptable while the database holds only the
demo records the app seeds for itself. Before real student data goes in — names,
student numbers, addresses, contact details — change it. That costs one step
later: Atlas → **SECURITY → Database & Network Access** → *Database Access* →
Edit → Autogenerate, then update `MONGODB_URI` in Vercel and redeploy. No code
changes.

---

## Step 1 — Sign in to Vercel with GitHub

1. Go to **https://vercel.com/signup**
2. Click **Continue with GitHub**
3. Click **Authorize Vercel**
4. If it asks about your plan, choose **Hobby** (free)

You will land on a dashboard that says you have no projects yet.

---

## Step 2 — Import the repository

1. Click **Add New…** (top right) → **Project**
2. Under *Import Git Repository*, find **World-Dash-Two/KLD-OJT**
   - If it is not listed, click **Adjust GitHub App Permissions** → choose
     **Only select repositories** → tick `KLD-OJT` → **Install**
3. Click **Import** next to it

Vercel now shows a configuration screen. **Do not click Deploy yet.**

---

## Step 3 — The settings that matter

On that configuration screen, expand what you need to change:

**Framework Preset** — leave it on **Other**.
The `vercel.json` in the repository already states the build command
(`npm run build`), the output folder (`dist`), and the install command
(`pnpm install --frozen-lockfile`). Leave the boxes in the dashboard alone; if
you type something different here it overrides the file and the build breaks.

**Root Directory** — leave blank.

Now open **Environment Variables** and add these four, one at a time. For each:
type the name, paste the value, leave all environments ticked, click **Add**.

| Name | Value |
|---|---|
| `MONGODB_URI` | your full Atlas string from the box above |
| `JWT_SECRET` | the 64-character random string below |
| `NODE_ENV` | `production` |
| `STRICT_DB` | `true` |

`JWT_SECRET` — copy this exact value:

```
1_1_ypVKVVNR0SwDkD7l4c7pwDhvyX1GcC22ObDo_5j4DUeYGQcQpB3atyH3txqD
```

`STRICT_DB=true` matters: without it the server quietly falls back to a
throwaway in-memory database when Atlas is unreachable, and you would see a
working site whose data vanishes. With it, the deployment fails loudly instead
of pretending.

Then click **Deploy**. The build takes about two minutes.

---

## Step 4 — Check it actually works

When it finishes you get a URL like `kld-ojt.vercel.app`. Open it and check, in
this order:

1. **The login page appears** — if the heading is there, the pages deployed.
2. **The address bar says nothing about "no API"** — that message only shows
   when no server answers.
3. **Sign in** as `maria.santos@kld.edu.ph` / `Student#2025` — this proves the
   API, the database and the session cookie all work together.
4. **Reload the page** — you stay signed in.
5. **Open Official Documents** — the Letter of Intent renders with Maria's
   details. This exercises a database read and the PDF writer.
6. **Sign out, sign in as** `coordinator@kld.edu.ph` / `Coordinator#2025` →
   **Institutional Documents** → **Memorandum of Agreement** → *Download draft
   PDF*.

If step 3 fails, the message on screen tells you which half is wrong:

- *"Could not reach the database"* → the `MONGODB_URI` is wrong, or Atlas is
  still blocking Vercel (the `0.0.0.0/0` rule in *Before you start*).
- *"Request failed with status 500"* → open **Vercel → your project →
  Logs**, and read the first red line. Send me that line.

---

## Step 5 — Make pushes deploy themselves

Nothing to do — it is already how Vercel works. From now on:

- Push to `main` → the live site updates in about two minutes.
- Push to `chua` → you get a separate preview URL for that branch, so you can
  check a change without touching the live one.

That is the whole loop. `git push`, wait two minutes, refresh.

---

## What is different once it is online

These are real limits of running on a serverless host, not things I left half
done:

1. **Uploads are capped at 3 MB, not 10 MB.** Vercel refuses any request whose
   body is over 4.5 MB. A scanned receipt at 3 MB is fine; a 10 MB phone photo
   of one is not. The upload screen now says "Maximum 3 MB" so nobody finds out
   by failing. Running the server on your own machine keeps the 10 MB limit.
2. **The first request after a quiet spell takes a moment.** The function goes
   cold and the database connection is re-established. Subsequent clicks are
   fast.
3. **Files still live in MongoDB.** Fine for a class project, wrong for real
   volume — object storage is the right shape eventually.

Everything else behaves exactly as it does locally: same pages, same
documents, same PDF output.

---

## If you would rather not use Vercel

The same code runs on any host that keeps a Node process alive — Render,
Railway, Fly.io. It is a normal Express server: `npm start` in `server/`, with
`MONGODB_URI` and `JWT_SECRET` set. `SERVE_CLIENT=1` makes it hand out the
built front end as well, exactly like `npm run demo:all` does locally.
