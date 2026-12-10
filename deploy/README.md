# Putting AI Doctor online (free, no card)

| Part | Where | What it is |
|---|---|---|
| Website (`frontend/`) | **Vercel** | the pages people see |
| Backend + ML API (`backend/`, `ml-api/`) | **Back4app Containers** | one container: `Dockerfile` + `deploy/start.sh`; the ML API is private inside it |
| Database | **Neon** | Postgres (a free container's disk is wiped on restart) |
| Emails | **your Gmail** | `deploy/gmail-script.gs` (free hosts block normal email sending) |

Why not Render or Hugging Face: since 2026 Render's free plan asks for a card and Hugging Face asks for a paid plan
for Docker Spaces; this project uses no card anywhere. (Their versions are kept in `../extra/h2-deploy-2026-12-10/`.)

Rules: every secret (database address, keys) is pasted **only** into these services' settings pages,
never into git or a chat. When a service asks for access to GitHub, choose **Only select repositories → ai-doctor**.

The free container is small (256 MB): the Dockerfile keeps memory low (small opcache, lighter password hashing,
OWASP's recommended minimum: 19 MiB, 2 passes).

---

## 1. Neon: the database (3 minutes)
neon.tech → Continue with GitHub → new project (any name, AWS region) → **Connect** → copy the address that has
**no `-pooler`** in it: everything between the quote marks, starting `postgresql://`. Paste it only into Back4app.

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

## 4. Back4app: the backend (about 10 minutes, mostly waiting)
1. back4app.com → **Sign up** → Continue with GitHub (free plan, no card).
2. **Build new app** → **Containers as a Service** → connect GitHub (only the ai-doctor repository) → choose `ai-doctor`.
3. Settings: branch `main`, root directory `./` (the Dockerfile is at the top), port **8080**,
   health check path `/up` (if asked).
4. **Environment variables**:
   | Name | Value |
   |---|---|
   | `DB_URL` | the Neon address from step 1 |
   | `APP_SECRET` | key 1 |
   | `MAIL_SCRIPT_KEY` | key 2 |
   | `MAIL_SCRIPT_URL` | the web app URL from step 2 |
   | `FRONTEND_URL` | `https://example.com` for now (step 6) |
5. **Create App**. When it is deployed, copy its address (like `https://ai-doctor-xxxx.b4a.run`) and set
   one more variable `APP_URL` = that address. Check: the address + `/up` answers.

## 5. Vercel: the website (3 minutes)
1. vercel.com → **Sign up** (Hobby, free) → Continue with GitHub (only the ai-doctor repository).
2. **Add New → Project** → import `ai-doctor` → **Root Directory**: `frontend`.
3. **Environment Variables**: `NEXT_PUBLIC_API_URL` = the Back4app address (no `/` at the end) → **Deploy**.
4. Copy the website address, e.g. `https://ai-doctor-xxxx.vercel.app`.

## 6. Connect the two
Back4app → the app → **Settings / Environment variables** → `FRONTEND_URL` = the Vercel address (no `/` at the end)
→ save and redeploy. This is the only site the API answers (config/cors.php).

## 7. Check it works
- The Vercel address: English and Arabic pages load.
- Sign up with a real address → the email arrives → the link works.
- A symptom check shows results, precautions and when to see a doctor (never any medicine).

## Updating later
Push to GitHub (branch `main`): Back4app and Vercel rebuild by themselves.

## When something is wrong
- **Back4app build or start fails**: the app → **Logs**; the last red lines say why.
  "APP_SECRET must be 32 random bytes" = key 1 is missing or was copied wrongly.
- **Website cannot reach the server**: check `NEXT_PUBLIC_API_URL` on Vercel and `FRONTEND_URL` on Back4app
  (exact addresses, no `/` at the end). After changing `NEXT_PUBLIC_API_URL`, Vercel must **Redeploy**.
- **No email**: the logs show "The Gmail script did not send the email"; check `MAIL_KEY` in the script equals
  `MAIL_SCRIPT_KEY`, and that the script's access is **Anyone**.
- **Turn everything off**: Back4app → app → delete or pause; Vercel → project → Settings → delete;
  Gmail script → Deploy → Manage deployments → Archive.
