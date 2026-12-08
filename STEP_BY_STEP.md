# Step by step: get it online

Everything is already committed and pushed (`dc3b3ff`). You do not need to touch
any code. You need to click through about ten minutes of settings.

Two sites are involved:

- **Atlas** (`cloud.mongodb.com`) — where the data lives. 3 short jobs.
- **Vercel** (`vercel.com`) — where the system runs. 4 short jobs.

Do them in order. Each step tells you what you should see before you move on.

---

# PART A — Atlas (the database)

You are not changing the password, so there are three jobs here: let Vercel
connect, copy the connection string, and narrow what that login is allowed to do.

> **The password never goes in a file in this repository.** You will paste it
> straight into Vercel's settings in Step B3. Anyone reading your GitHub repo —
> including anyone you share it with — should not be able to reach the database
> with it.

---

## Step A1 — Sign in

1. Open **https://cloud.mongodb.com**
2. Sign in.
3. In the left sidebar, click **DATABASE** → **Clusters**.
4. You should see your cluster listed — **Chuu**, or `Cluster0`.

> **The sidebar changed recently.** Older instructions (and older Atlas
> tutorials) say "Deployment". That section no longer exists. The cluster is
> under **DATABASE → Clusters**. Network and database users, once two separate
> pages, are now one page: **SECURITY → Database & Network Access**.

> Not sure which cluster? The one that already has your students in it. If you
> have two, use the one you recognise as the working one.

---

## Step A2 — Let Vercel connect

Vercel's servers do not have fixed addresses, so an allowlist that names only
your home IP will refuse them, and sign-in will fail with "could not reach the
database".

1. Left sidebar → **SECURITY** → **Database & Network Access**
2. Click the **Network Access** tab at the top of that page

   *(There is no separate "Network Access" item in the sidebar any more.)*

3. Click **+ Add IP Address**
4. In the box, type exactly:

   ```
   0.0.0.0/0
   ```

5. In the description, type: `Vercel`
6. Click **Confirm**
7. **You should see:** `0.0.0.0/0` in the list, with status *Active*.

> This opens the database to any address, which is normal for a deployed app —
> but it means the login is the only thing guarding your data. Step A4 is what
> keeps that door as narrow as possible.

---

## Step A3 — Copy the connection string

1. Left sidebar → **DATABASE** → **Clusters**
2. Next to your cluster name, click the **Connect** button
3. Choose **Drivers**
4. You will see a string like:

   ```
   mongodb+srv://<db-user>:<db_password>@chuu.q8kxuen.mongodb.net/?retryWrites=true&w=majority
   ```

   The username is the one shown on the **Database Access** page from Step A4 —
   it may be `kld_db`, or something like `jantzenchua_db_user`. The Connect
   dialog fills the username in for you, so **do not retype it**; only the
   password part needs your attention.

5. Click the **copy** button, then paste it into Notepad

6. Now edit it by hand, two changes:

   **Change 1** — replace `<db_password>` (with its angle brackets) with the
   password you already use for that database user. Copy it exactly out of your notes; one
   wrong character is the most common cause of a failed deployment.

   **Change 2** — add the database name `kld-practicum` right after `.net/` and
   before the `?`. So `.net/?` becomes `.net/kld-practicum?`.

   The finished string should have this shape — **your** cluster name, **your**
   password:

   ```
   mongodb+srv://jantzenchua_db_user:YourPassword@chuu.q8kxuen.mongodb.net/kld-practicum?retryWrites=true&w=majority
   ```

7. Check it once more:
   - does it say `kld-practicum` after `.net/`? ✔
   - is there no `<` or `>` left in it? ✔
   - are there no spaces at either end? ✔

Keep Notepad open — you need it in Step B3.

---

## Step A4 — Give the app its own database user (optional, and easier than editing)

**Skip this if the edit dialog will not cooperate.** It is hardening, not a
requirement: the system deploys and works without it.

There are two ways to do it. The second one avoids the Edit dialog entirely and
is the one to use if editing feels stuck.

### Why bother at all

The existing user holds `atlasAdmin`, which can create and drop *any* database on
the cluster. The app only ever reads and writes its own data, so the extra power
is pure downside.

### Option 1 — edit the existing user

1. **SECURITY** → **Database & Network Access** → **Database Access** tab
2. **EDIT** on `jantzenchua_db_user`
3. The roles are folded inside a collapsed row labelled
   `Built-in Role   1 SELECTED` — click it to expand
4. Open the dropdown inside it and choose **Read and write to any database**
5. Scroll down, click **Update User**

If you cannot open that row, or the dropdown will not change, stop — use
Option 2. Do not spend more time on it.

### Option 2 — add a second user just for the app (recommended)

This leaves the existing user untouched, which means nothing you have already set
up can break.

1. **SECURITY** → **Database & Network Access** → **Database Access** tab
2. Click **+ ADD NEW DATABASE USER**
3. Authentication Method: leave it on **Password**
4. Username: `kld_app`
5. Click **Autogenerate Secure Password**, then **Copy** it into Notepad
6. Expand **Built-in Role**, and choose **Read and write to any database**
7. Click **Add User**
8. **You should see:** a second row, `kld_app`, with only `readWrite@…`

Now use **`kld_app`** as the username in the connection string from Step A3, with
the password you just copied. The old user stays there for your own tools and is
never referenced by the deployed app.

> Worth noticing: this also means the password that was typed into chat is not
> the one running in production. You have not changed it — you have simply given
> the app its own credentials.

---

## About the password

You have chosen to keep the current one, which is fine for what this is right
now — the only records in it are the demo students the app seeds itself. Two
things to keep in mind:

- **Do not put real student records in it** until the password is changed. Once
  real personal data is in there, a password that has been typed into a chat is
  a data-privacy problem, not just a security one — and this system handles
  student numbers, addresses and contact details.
- **Changing it later costs one step:** Atlas → **SECURITY → Database & Network
  Access** → *Database Access* tab → **Edit** → **Autogenerate**, then update the
  `MONGODB_URI` value in Vercel and redeploy. Nothing in the code depends on the
  old password.

# PART B — Vercel (the server)

## Step B1 — Sign up with GitHub

1. Open **https://vercel.com/signup**
2. Click **Continue with GitHub**
3. Sign in to GitHub if it asks
4. Click **Authorize Vercel**
5. If it asks you to choose a plan, pick **Hobby** (free)
6. **You should see:** a dashboard saying you have no projects yet.
7. If it asks for a team name, any name is fine.

---

## Step B2 — Import the repository

1. Click the **Add New…** button, top right
2. Choose **Project**
3. Under *Import Git Repository*, look for **World-Dash-Two/KLD-OJT**

   **If you do not see it:** click **Adjust GitHub App Permissions** → choose
   **Only select repositories** → tick `KLD-OJT` → click **Install**.

4. Click **Import** next to the repository name
5. **You should see:** a configuration screen titled *Configure Project*, with
   a Framework Preset dropdown and an Environment Variables section.

**Stop here and do Step B3 before clicking Deploy.**

---

## Step B2b — If the project exists but has no Git repository

You may see a project page saying **No Production Deployment / Your Production
Domain is not serving traffic**, with a recommendation to **Connect Git
Repository**. That means the project was created without attaching the code, so
there is nothing to build. Fix it in this order.

**First, add the environment variables** (Step B3 below). Do it before connecting
the repository, or the first deployment builds without them and the live site
fails with a database error.

**Then connect the repository:**

1. Click **Connect Git Repository** on the project page
2. A list of your GitHub repositories appears
3. Choose the one that contains this code

If `World-Dash-Two/KLD-OJT` is not in that list, you do not have access to the
organisation. You do not need it — fork the repository instead:

1. Open **https://github.com/World-Dash-Two/KLD-OJT** (it is public)
2. Click **Fork** → **Create fork**
3. Go back to Vercel and refresh the repository list
4. Choose **zenitychu/KLD-OJT**

Connecting the repository starts a deployment of the `main` branch immediately.
From then on, every push to `main` on that repository deploys.

> If a previous attempt left an empty repository called `KLD-intern` under your
> account, do not connect that one. It has no code in it. Delete it on GitHub
> whenever you like.

---

## Step B3 — Add TWO environment variables

There is a shortcut here worth taking: **you only need two, not four.**

Vercel sets `NODE_ENV=production` itself for production deployments, and this
server already treats production as strict — it refuses to fall back to a
throwaway database when `NODE_ENV` is `production`. So `NODE_ENV` and `STRICT_DB`
are already doing their job without you typing them. Adding them by hand is
harmless but pointless.

1. Left sidebar → **Environment Variables**
2. Click **Add New** (or the **+** / empty row, depending on the layout)

### Variable 1

| Field | Value |
|---|---|
| **Key** | `MONGODB_URI` |
| **Value** | your full `mongodb+srv://…` string |

### Variable 2

| Field | Value |
|---|---|
| **Key** | `JWT_SECRET` |
| **Value** | paste the 64 characters from the box below |

```
P1_wUvtFR2XDzRU4l-6QBwMh0ZaFHuGp86mHK1ZAjggRTf_Bp_6bQMDI-s1MYuY_
```

For each one: type the key, paste the value, leave every environment checkbox
ticked, click **Save**.

3. **You should see:** two rows listed, and anything you set earlier on top.

> If the box you are typing into looks like a single field with no separate
> "Key" and "Value" boxes, you pasted both at once. Clear it and use the two
> separate boxes.

---

## Step B4 — Deploy

1. Click the big **Deploy** button
2. Watch the log. It will say *Installing dependencies*, *Building*, then
   *Deploying*.
3. Wait — it takes 1–3 minutes the first time.
4. **You should see:** a screen with confetti and a **Visit** button, plus a URL
   like `kld-ojt-xxxx.vercel.app`.

**If the build fails**, click **View Build Logs** and read the first red line.
Copy that line and send it to me. Do not try to fix it by changing settings —
that usually makes the next error harder to read.

---

# PART C — Check it works

Open the URL Vercel gave you. Go through these six checks **in order**. Each one
proves a different part; stopping at the first failure tells us exactly what is
wrong.

## Check 1 — the page loads

- **Expected:** the KLD login screen, gold and green.
- **If it is blank or 404:** the build produced nothing. Tell me, and include the
  build log's first red line.

## Check 2 — no "no API" warning

- **Expected:** no grey box under the Sign in button.
- **If that box says no API is answering:** the function did not deploy. Tell me.

## Check 3 — sign in as a student

1. Email: `maria.santos@kld.edu.ph`
2. Password: `Student#2025`
3. Click **Sign In**

- **Expected:** you land in the student workspace with "Maria Clara Santos" in
  the top right.
- **If you see "Could not reach the database":** `MONGODB_URI` is wrong, or Step
  A3 was skipped. Re-check the string for a missing password or missing
  `kld-practicum`.
- **If you see "Request failed with status 500":** open Vercel → your project →
  **Logs**, copy the first red line, send it to me.

## Check 4 — reload the page

Press **F5**.

- **Expected:** you stay signed in. This proves the login session works over the
  real internet, not just on your machine.

## Check 5 — a document renders

1. In the top menu, click **OFFICIAL DOCUMENTS**
2. Look at the preview

- **Expected:** a Letter of Intent with her name, *Bachelor of Science in
  Psychology*, *4th Year*, Metro Dasmariñas Medical Center, 400 hours, and the
  dates *12 January 2026 to 24 April 2026*.

## Check 6 — the coordinator side

1. Click the arrow at the far top right to sign out
2. Sign in: `coordinator@kld.edu.ph` / `Coordinator#2025`
3. Top menu → **INSTITUTIONAL DOCUMENTS**
4. Click the **Memorandum of Agreement** tab
5. Click **Download draft PDF**

- **Expected:** an 8-page PDF opens: 16 articles, signature page, and an
  acknowledgment page at the end.

If all six pass, the system is live. Send me the URL and I will look at it
myself.

---

# Part D — from now on

Nothing to configure. Every push deploys itself:

- Push to `main` → the live site updates in about 2 minutes.
- Push to `chua` → Vercel gives you a separate preview URL for that branch, so
  you can check a change before it goes live.

In PowerShell, from the `KLD-OJT` folder:

```powershell
git add .
git commit -m "what you changed"
git push
```

---

# Three things to know about the live version

These are limits of the host, not unfinished work:

1. **Uploads are capped at 3 MB online** (10 MB on your own machine). Vercel
   refuses any request over 4.5 MB, and file data grows about a third on the way
   in. The upload screen says "Maximum 3 MB" so no one discovers it by failing.
2. **The first visit after a quiet spell takes a few seconds.** The function
   sleeps when unused and wakes on the next request. Normal.
3. **People can sign in with the demo passwords.** `Student#2025` and
   `Coordinator#2025` are printed in the guide and were seeded into the
   database. That is fine while you are demonstrating it; before real students
   use it, you want those changed and the seed disabled in production. Say the
   word and I will do that.

---

# If something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| Build fails on Vercel | usually a dependency or config problem | send me the first red line of the log |
| "Could not reach the database" | wrong `MONGODB_URI` or blocked IP | redo Steps A3 and A4 |
| "Request failed with status 500" | server error inside a route | send me the first red line in Vercel → Logs |
| Login says wrong password | the database was seeded with different demo values | tell me, I will check the seed |
| Page loads, then everything 404s | the deployment produced no files | send me the build log |
