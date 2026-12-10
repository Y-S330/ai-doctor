# Putting AI Doctor online

**Status (10 Dec 2026): not live yet.** Everything is ready to deploy; what is missing is a free server for the
backend. The project's rule is zero cost and no card, and in late 2026 every free container host checked needs
something more (see "Where to run the backend").

| Part | Where | What it is |
|---|---|---|
| Website (`frontend/`) | **Vercel** (free, no card) | the pages people see |
| Backend + ML API (`backend/`, `ml-api/`) | **a container host** (below) | one container: `Dockerfile` + `deploy/start.sh`; the ML API is private inside it |
| Database | **Neon** (free, no card) | Postgres (a free container's disk is wiped on restart) |
| Emails | **your Gmail** | `deploy/gmail-script.gs` (free hosts block normal email sending) |

Rules: every secret (database address, keys) is pasted **only** into these services' settings pages,
never into git, a chat or a screenshot (crop logs before sharing: an error can print the database address).
When a service asks for access to GitHub, choose **Only select repositories → ai-doctor**.

## Where to run the backend (checked 10 Dec 2026)
| Host | Free? | Why not (yet) |
|---|---|---|
| Render (free web service) | yes, 512 MB, Frankfurt | asks for a card to verify (a $1 hold, not charged) |
| Hugging Face Spaces (Docker) | no | Docker Spaces need the paid PRO plan |
| Back4app Containers | yes, no card, 256 MB | the free address only lives 60 minutes |
| Koyeb | yes | asks for a card |
| Azure for Students | yes, $100 credit a year, no card | needs a working university account or the GitHub Student Pack |
| Your own PC + ngrok (what the team used) | yes, no card, one fixed free address | works only while the PC is on |

Ready when one of these opens up: **Azure for Students** (after the GitHub Student Pack or a working university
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

## 4. The backend on a container host
Create a service from the GitHub repository `Y-S330/ai-doctor`, branch `main`, root `./`, build with the
**Dockerfile**, port **8080**, health check `/up`. Environment variables (each value pasted on its own, without
the name and without quote marks):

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
- **No email**: the logs show "The Gmail script did not send the email"; check `MAIL_KEY` in the script equals
  `MAIL_SCRIPT_KEY`, and that the script's access is **Anyone**.
- **Turn the email script off**: Gmail script → Deploy → Manage deployments → Archive.
