# How we work, and how to see the work

## The split

| Who | Job |
|---|---|
| You and your group | change the code, push to GitHub |
| Your classmate | owns the Vercel project, so they deploy it and share the live URL |

That works. But it has one consequence worth being blunt about:

> **A push to GitHub does not make the live site change until your classmate's
> Vercel project rebuilds from it.**

So there are two different questions, and they have different answers:

1. *"Does my code work?"* — you answer this yourself, locally, in minutes.
2. *"Is it on the live site?"* — only your classmate can tell you.

Keep them separate and nothing gets confusing.

---

# 1. Testing your own changes (you, on your computer)

Do this **before** you push. It takes about two minutes once set up.

## The one-time setup

In PowerShell, from your `KLD-OJT` folder:

```powershell
npm install
cd server
npm install
cd ..
npm run build
```

You only do this once. It downloads the libraries.

## Every time you want to see the site working

Two commands, one terminal:

```powershell
cd $HOME\KLD-OJT\server
npm run demo:all
```

Wait for the line:

```
Serving the built client from ...\dist
API listening on http://localhost:4000
```

Leave that window open, then open **http://localhost:4000** in your browser.

That is the whole system running on your own machine: pages, API and a temporary
database, on one address. Sign in with:

- student: `maria.santos@kld.edu.ph` / `Student#2025`
- coordinator: `coordinator@kld.edu.ph` / `Coordinator#2025`

Click through everything you changed. If it works here, it works.

Stop it with **Ctrl+C** in that window when you are done.

> The temporary database is re-created every time you start it, so anything you
> upload or approve disappears when you stop. That is intended — the demo
> students come back each time, so you always have something to click.

## If you changed the pages

`npm run demo:all` serves the **built** copy of the site, so a source change is
not visible until you rebuild:

```powershell
cd $HOME\KLD-OJT
npm run build
```

Run that, then refresh the browser. Two commands instead of one, and it is the
one thing that catches people out — "I changed it but nothing happened" is almost
always a missing `npm run build`.

If you are only changing the server (routes, database, documents), you do not
need to rebuild — just restart `demo:all`.

## If you changed the server or database

```powershell
cd $HOME\KLD-OJT\server
npm test
```

This runs 38 automated tests: signing in, uploading, approving, reserving slots,
generating the four documents. All 38 must pass. If any fail, the message names
the behaviour that broke — do not push on a red run.

---

# 2. Seeing it on the live site (your classmate, at Vercel)

Push to GitHub as usual:

```powershell
cd $HOME\KLD-OJT
git add .
git commit -m "what you changed"
git push
```

Then:

- **If their Vercel project is connected to the repo**, it starts rebuilding
  automatically within a minute and the live site updates in 2–3 minutes. Nothing
  more to do.
- **If it is not connected yet**, or they deploy manually, send them the message
  below.

## Message to send your classmate

> Hi — I pushed changes to World-Dash-Two/KLD-OJT (`main` branch). Could you
> redeploy so the live site picks them up?
>
> If you are setting it up: the project needs these environment variables —
> `MONGODB_URI` and `JWT_SECRET` — and nothing else. Leave the Framework Preset
> as "Other" and Root Directory empty; `vercel.json` in the repo sets the build.
>
> If the build fails, please send me the first red line from the build log.

## Knowing whether it updated

Every deployment has a short commit hash. Ask for it, or compare it with your
last `git log --oneline -1`. If the live site's deployment hash matches your
latest commit, the live site has your work. If it is older, it does not — no
matter how many times you refresh.

---

# 3. What is public and what is not

Your GitHub repo is **public**. That means:

- **Anyone can read the code**, including the demo passwords in `seed.js` and the
  signatory names in the document templates.
- **The database is not public.** It is behind a password that lives in Vercel's
  settings, never in the repo.
- **Do not put personal data in a committed file.** Student names, numbers,
  addresses, real phone numbers — none of that belongs in a file you push.

The demo accounts (`Student#2025`, `Coordinator#2025`) are fine to have in the
repo because they only unlock the demo data the app seeds for itself.

---

# 4. The GitHub Pages link

`https://world-dash-two.github.io/KLD-OJT/` still loads a page, and it will
always say it cannot sign anyone in. That is not broken and not fixable: Pages
serves files only, and this system needs a running server. Use the Vercel URL
for anything real.

---

# Quick reference

| I want to… | Do this |
|---|---|
| see my changes working | `cd $HOME\KLD-OJT\server; npm run demo:all` → open `localhost:4000` |
| …after editing pages | `npm run build` first, in `KLD-OJT`, then restart |
| check nothing broke | `cd server; npm test` |
| share my work | `git add . ; git commit -m "..." ; git push` |
| get it on the live site | ask your classmate to redeploy |
| check what is pushed | `git log --oneline -1` |
