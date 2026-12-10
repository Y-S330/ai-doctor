# Putting AI Doctor online

**Status: live since 10 Dec 2026.** Website https://ai-doctor-orcin.vercel.app, backend
https://ai-doctor-api-production-77ca18db.up.railway.app (check: `/up`). All free, no card.
Both update by themselves a few minutes after a push to `main` on GitHub.

| Part | Where | What it is |
|---|---|---|
| Website (`frontend/`) | **Vercel** (free, no card) | the pages people see |
| Backend + ML API (`backend/`, `ml-api/`) | **Railway** free plan (below) | one container: `Dockerfile` + `deploy/start.sh`; the ML API is private inside it |
| Database | **Neon** (free, no card) | Postgres (a free container's disk is wiped on restart) |
| Emails | **your Gmail** | `deploy/gmail-script.gs` (free hosts block normal email sending) |

Rules: every secret (database address, keys) is pasted **only** into these services' settings pages,
never into git, a chat or a screenshot (crop logs before sharing: an error can print the database address).
When a service asks for access to GitHub, choose **Only select repositories → ai-doctor**.

## Where to run the backend (checked 10 Dec 2026)
**Used: Railway.** Its free plan gives $5 of use every month with no card (since 4 Dec 2026): up to 0.5 GB
memory per service and a free `*.up.railway.app` address. New accounts start with a 30-day trial, then move
to the free plan by themselves (never click "Upgrade"). Services sleep after 5–10 quiet minutes and wake on
the next visit. Railway checks the GitHub account first; a "Limited Trial" would block outgoing traffic
(the database and the Gmail script). Comparison notes: `deploy/HOSTING_CHECK_2026-12-10.md`.

Other hosts checked, kept as backups:

| Host | Free? | Why not (yet) |
|---|---|---|
| Render (free web service) | yes, 512 MB, Frankfurt | asks for a card to verify (a $1 hold, not charged); `render.yaml` is ready |
| Hugging Face Spaces (Docker) | no | Docker Spaces need the paid PRO plan |
| Back4app Containers | yes, no card, 256 MB | the free address only lives 60 minutes |
| Koyeb | yes | asks for a card |
| Azure for Students | yes, $100 credit a year, no card | needs a working university account or the GitHub Student Pack |
| Your own PC + ngrok (what the team used) | yes, no card, one fixed free address | works only while the PC is on |

If Railway stops being free: **Azure for Students** (after the GitHub Student Pack or a working university
account), **Render** (with a small card of the student's own, e.g. a virtual prepaid card), or **PC + ngrok** for
demos. The `Dockerfile` works on any of the container hosts: it listens on `PORT` (8080 by default), runs as a
normal user, and fits in 256 MB (small opcache; Argon2id at OWASP's minimum, 19 MiB / 2 passes).
On Render use **New → Blueprint** with `render.yaml` (it asks for the values in step 4 except `APP_URL`, which Render
fills in itself). The Hugging Face version is kept in `../extra/h2-deploy-2026-12-10/`.

---

## 1. Neon: the database (3 minutes)
neon.tech → Continue with GitHub → new project (any name; region near the backend's) → **Connect** → copy the
address with **no `-pooler`** in it: everything between the quote marks, starting `postgresql://`.

## 2. Gmail script: the emails (3 minutes)
1. script.google.com (signed in to the Gmail that should send) → **New project** → paste all of
   `deploy/gmail-script.gs` → name it `AI Doctor mail` → **Save**.
2. **Deploy → New deployment** → type **Web app** → *Execute as:* **Me** → *Who has access:* **Anyone** → **Deploy**
   → Authorize → *Advanced* → *Go to AI Doctor mail* → **Allow**.
3. Keep the **Web app URL** (ends in `/exec`).

## 3. Two random keys
Run this line **twice** in PowerShell and keep both results (key 1, key 2):
```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```
Gmail script: gear (**Project Settings**) → **Script properties** → add `MAIL_KEY` = key 2 → **Save**.

## 4. The backend on Railway (10 minutes)
1. railway.com → **Login with GitHub** (only the ai-doctor repository). It should say **Trial Plan**, not
   "Limited Trial".
2. **New Project → GitHub Repository → Y-S330/ai-doctor**. Railway finds the `Dockerfile` itself. The first
   start fails ("Healthcheck failure") until the variables below are in: that is expected.
3. The service → **Variables → + New Variable** for each row below (each value pasted on its own, without the
   name and without quote marks), plus `PORT` = `8080`. Then the purple **Deploy** button.
4. **Settings → Networking → Generate Domain** (port 8080) if it has no `*.up.railway.app` address yet;
   then add `APP_URL` = `https://` + that address (Railway does not fill it in, unlike Render).
5. Optional: **Settings → Healthcheck Path** `/up`.

On another container host: the same repository, branch `main`, root `./`, **Dockerfile**, port **8080**,
health check `/up`, and the same variables.

| Name | Value |
|---|---|
| `DB_URL` | the Neon address from step 1 (starts `postgresql://`) |
| `APP_SECRET` | key 1 |
| `MAIL_SCRIPT_KEY` | key 2 |
| `MAIL_SCRIPT_URL` | the web app URL from step 2 |
| `FRONTEND_URL` | `https://example.com` for now (step 6) |
| `APP_URL` | the service's own address, once it has one |

Check: the service address + `/up` answers.

## 5. Vercel: the website (3 minutes)
1. vercel.com → **Sign up** (Hobby, free) → Continue with GitHub (only the ai-doctor repository).
2. **Add New → Project** → import `ai-doctor` → **Root Directory**: `frontend`.
3. **Environment Variables**: `NEXT_PUBLIC_API_URL` = the backend address (no `/` at the end) → **Deploy**.

## 6. Connect the two
On the backend host: `FRONTEND_URL` = the Vercel address (no `/` at the end), save and redeploy.
This is the only site the API answers (config/cors.php).

## 7. Check it works
- English and Arabic pages load; sign up → the email arrives → the link works.
- A symptom check shows results, precautions and when to see a doctor (never any medicine).
- HTTPS: hybrid post-quantum key exchange (X25519MLKEM768) and a certificate chain without P-256 CA keys
  (Phase H in IMPROVEMENT_PLAN.md).

## When something is wrong
- **Build or start fails**: the host's logs; the last red lines say why.
  "APP_SECRET must be 32 random bytes" = key 1 missing or copied wrongly.
  "connection to server at 127.0.0.1, port 5432" = `DB_URL` is wrong (often the name `DB_URL=` or quote marks
  were pasted into the value).
- **Website cannot reach the server**: check `NEXT_PUBLIC_API_URL` (Vercel) and `FRONTEND_URL` (backend):
  exact addresses, no `/` at the end. After changing `NEXT_PUBLIC_API_URL`, Vercel must **Redeploy**.
- **Health check fails, logs mention the database**: use Neon's address with **Connection pooling OFF**
  (no `-pooler` in it).
- **No email**: the logs show "The Gmail script did not send the email (HTTP 200: reason)". The reason says what
  to fix:
  - `wrong key`: `MAIL_KEY` in the script must equal `MAIL_SCRIPT_KEY`.
  - `bad request: Failed to send email…`: Gmail refused the email itself. On 10 Dec 2026 the cause was a picture
    from an outside image site (top4top) in the email; emails now only use the website's own logo. Keep it so.
  - A Google page instead of a reason: the script's access is not **Anyone**.
  Test the script on its own: script editor → run a function → *Executions* (left) shows each run.
- **Slow (each click ~2 s)**: Railway and Neon should be in the same region (Railway: service → Settings →
  Region; Neon: project → Settings). `DB_PERSISTENT=true` in the `Dockerfile` keeps the database connection open;
  a `DB_PERSISTENT` = `false` variable on Railway turns that off if it ever causes trouble.
- **Turn the email script off**: Gmail script → Deploy → Manage deployments → Archive.
