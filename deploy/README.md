# Putting AI Doctor online (free, no card)

| Part | Where | What it is |
|---|---|---|
| Website (`frontend/`) | **Vercel** | the pages people see |
| Backend + ML API (`backend/`, `ml-api/`) | **Hugging Face Space** (Docker) | one container: `Dockerfile` + `deploy/start.sh`; the ML API is private inside it |
| Database | inside the Space, backed up to a **private** Hugging Face dataset | `deploy/db_backup.py` (a free Space's disk is wiped on restart, and it cannot reach outside databases) |
| Emails | **your Gmail** | `deploy/gmail-script.gs` (free hosts block normal email sending) |

Why not Render: since 2026 its free plan asks for a card, and this project uses no card anywhere.

Rules: every secret (keys, tokens) is pasted **only** into these services' settings pages or their own login
prompts, never into git or a chat.

Free-plan limits: the Space sleeps after 48 hours without visitors (the next visit wakes it, about a minute);
the database is backed up at most a minute after a change; Gmail sends about 100 emails a day.

---

## 1. Gmail script: the emails (3 minutes)
1. script.google.com (signed in to the Gmail that should send) → **New project** → paste all of
   `deploy/gmail-script.gs` → name it `AI Doctor mail` → **Save**.
2. **Deploy → New deployment** → type **Web app** → *Execute as:* **Me** → *Who has access:* **Anyone** → **Deploy**
   → Authorize → *Advanced* → *Go to AI Doctor mail* → **Allow**.
3. Keep the **Web app URL** (ends in `/exec`) for step 4.

## 2. Hugging Face: account and upload key (3 minutes)
1. huggingface.co → **Sign up** (free, no card).
2. Profile picture → **Access Tokens** → **Create new token** → type **Write**, name `ai-doctor-upload` → copy it.
3. On the PC, log in once (the prompt hides what you paste; answer **n** to "Add token as git credential?"):
   ```powershell
   & "C:\Users\User\tools\hf-venv\Scripts\hf.exe" auth login
   ```

## 3. Upload the backend (from the project folder)
```powershell
& "C:\Users\User\tools\hf-venv\Scripts\python.exe" deploy\upload-to-hf.py Y-S330/ai-doctor
```
This makes the Space (if needed) and sends only what the container needs, as saved in git (branch `main`).
The Space starts building; it can only start after step 4.

## 4. The Space's settings
1. Make two random keys: run this line **twice** in PowerShell and keep both results (key 1, key 2):
   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```
2. huggingface.co/spaces/Y-S330/ai-doctor → **Settings** → **Variables and secrets**:
   - **New secret** `APP_SECRET` = key 1
   - **New secret** `MAIL_SCRIPT_KEY` = key 2
   - **New secret** `MAIL_SCRIPT_URL` = the web app URL from step 1
   - **New secret** `HF_TOKEN` = the token from step 2 (lets the Space keep its database backup)
   - **New variable** `FRONTEND_URL` = `https://example.com` for now (step 6)
3. In the Gmail script: gear (**Project Settings**) → **Script properties** → add `MAIL_KEY` = key 2 → **Save**.
4. The Space restarts. When it shows **Running**, check `https://y-s330-ai-doctor.hf.space/up` answers.

## 5. Vercel: the website (3 minutes)
1. vercel.com → **Sign up** (Hobby, free) → Continue with GitHub (allow only the ai-doctor repository).
2. **Add New → Project** → import `ai-doctor` → **Root Directory**: `frontend`.
3. **Environment Variables**: `NEXT_PUBLIC_API_URL` = `https://y-s330-ai-doctor.hf.space` → **Deploy**.
4. Copy the website address, e.g. `https://ai-doctor-xxxx.vercel.app`.

## 6. Connect the two
Space → Settings → Variables → `FRONTEND_URL` → the Vercel address (no `/` at the end) → Save (the Space restarts).
This is the only site the API answers (config/cors.php).

## 7. Check it works
- The Vercel address: English and Arabic pages load.
- Sign up with a real address → the email arrives → the link works.
- A symptom check shows results, precautions and when to see a doctor (never any medicine).
- After a restart (Space → Settings → **Restart**), the account still exists (the backup works).

## Updating later
Save the change in git (branch `main`), then run step 3 again. Push to GitHub as usual.

## When something is wrong
- **Space shows "Runtime error" / "Build error"**: open the Space → **Logs** (Build or Container); the last red lines say why.
  "APP_SECRET must be 32 random bytes" = key 1 is missing or was copied wrongly.
- **Website cannot reach the server**: wait a minute (the Space was asleep), then check `NEXT_PUBLIC_API_URL` on Vercel
  and `FRONTEND_URL` on the Space (exact addresses, no `/` at the end). After changing `NEXT_PUBLIC_API_URL`, Vercel
  must **Redeploy**.
- **No email**: the Space logs show "The Gmail script did not send the email"; check `MAIL_KEY` in the script equals
  `MAIL_SCRIPT_KEY`, and that the script's access is **Anyone**.
- **Turn everything off**: Space → Settings → **Pause**; Vercel → project → Settings → delete;
  Gmail script → Deploy → Manage deployments → Archive.
