# Putting AI Doctor online (free, no card)

Four free services, each signed in with **"Continue with GitHub"**:

| Part | Where | What it is |
|---|---|---|
| Website (`frontend/`) | **Vercel** | the pages people see |
| Backend + ML API (`backend/`, `ml-api/`) | **Render** | one container: `Dockerfile` + `deploy/start.sh`; the ML API is private inside it |
| Database | **Neon** | Postgres (Render's free disk is wiped on every restart) |
| Emails | **Your Gmail** | `deploy/gmail-script.gs` (Render's free plan blocks normal email sending) |

Rules: every secret (database address, keys) is pasted **only** into these services' settings pages,
never into git or a chat. When a service asks for access to GitHub, choose **Only select repositories → ai-doctor**.

Free-plan limits worth knowing: Render sleeps after 15 minutes without visitors (the first visit after that
takes about a minute); Neon sleeps after 5 minutes (wakes in under a second); Gmail sends about 100 emails a day.

---

## 1. Neon: the database (about 3 minutes)
1. neon.tech → **Sign up** → Continue with GitHub.
2. Create a project: name `ai-doctor`, Postgres version as offered, region **closest to Render's**
   (e.g. *AWS Europe (Frankfurt)* if you choose Frankfurt on Render).
3. On the project page: **Connect** → copy the connection string. It looks like
   `postgresql://neondb_owner:…@ep-….neon.tech/neondb?sslmode=require…`
   Keep it for step 3. (It contains the database password: paste it only into Render.)

## 2. Gmail script: the emails (about 3 minutes)
1. script.google.com (signed in to the Gmail that should send the emails) → **New project**.
2. Delete what is there, paste the whole of `deploy/gmail-script.gs`, name the project `AI Doctor mail`, **Save**.
3. **Deploy → New deployment** → type **Web app** → *Execute as:* **Me** → *Who has access:* **Anyone** → **Deploy**.
   Google asks you to allow the script to send email as you: allow it (it is your own script).
4. Copy the **Web app URL** (ends in `/exec`). Keep it for step 3.
   (The key is added in step 3.6, after Render makes it.)

## 3. Render: the backend (about 10 minutes, most of it waiting)
1. render.com → **Get Started** → Continue with GitHub (allow only the ai-doctor repository).
2. **New → Blueprint** → choose `Y-S330/ai-doctor`. Render reads `render.yaml` and shows one service, `ai-doctor-api`.
3. It asks for three values:
   - `DB_URL`: the Neon string from step 1.
   - `MAIL_SCRIPT_URL`: the web app URL from step 2.
   - `FRONTEND_URL`: not known yet; type `https://example.com` for now (changed in step 5).
4. **Apply** (or **Deploy Blueprint**). The first build takes about 5–10 minutes.
5. When it says **Live**, copy the service address at the top, e.g. `https://ai-doctor-api.onrender.com`.
   Check: that address + `/up` shows a green "Application up" page.
6. Service → **Environment** → find `MAIL_SCRIPT_KEY` → reveal and copy it. In the Gmail script:
   **Project Settings** (gear) → **Script properties** → **Add** → name `MAIL_KEY`, value = what you copied → **Save**.

## 4. Vercel: the website (about 3 minutes)
1. vercel.com → **Sign up** → Continue with GitHub (allow only the ai-doctor repository).
2. **Add New → Project** → import `ai-doctor`.
3. **Root Directory**: `frontend` (click Edit). Framework: Next.js (found by itself).
4. **Environment Variables**: name `NEXT_PUBLIC_API_URL`, value = the Render address from step 3.5
   (no `/` at the end).
5. **Deploy**. When it is done, copy the website address, e.g. `https://ai-doctor-xxxx.vercel.app`.

## 5. Connect the two (2 minutes)
Render → `ai-doctor-api` → **Environment** → `FRONTEND_URL` → the Vercel address (no `/` at the end)
→ **Save, rebuild and deploy**. This is the only site the API answers (config/cors.php).

## 6. Check it works
- Open the Vercel address: English and Arabic pages load.
- Sign up with a real address → the verification email arrives (from your Gmail) → the link works.
- Run a symptom check → results show, with precautions and when to see a doctor (never any medicine).
- `https://<render-address>/up` answers; an unknown address such as `/does-not-exist` shows a plain
  error page with no code or settings.

## When something is wrong
- **Render build fails**: Render → service → **Events / Logs**; the last red lines say why.
- **Website says it cannot reach the server**: wait a minute (Render was asleep), then check
  `NEXT_PUBLIC_API_URL` on Vercel and `FRONTEND_URL` on Render (exact addresses, no `/` at the end).
  After changing `NEXT_PUBLIC_API_URL`, Vercel must **Redeploy** (it is built into the pages).
- **No email**: Render logs show "The Gmail script did not send the email"; check `MAIL_KEY` in the script
  matches `MAIL_SCRIPT_KEY` on Render, and that the deployment's access is **Anyone**.
- **Turn everything off**: Render → service → Suspend; Vercel → project → Settings → delete;
  Gmail script → Deploy → Manage deployments → Archive.
