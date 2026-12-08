# AI Doctor (MediGuide AI) — main project

The working code. Older versions, duplicates and the old TF-IDF model are in `../extra`.
Every move is listed in `../MOVE_LOG.csv` (old path -> new path). Nothing was deleted.

## Parts

| Folder | What it is | Run |
|---|---|---|
| `frontend/` | Next.js 16 web app (newest version: FIXED_4, with `src/lib/auth.ts`) | `npm run dev` (set URLs in `.env.local`) |
| `backend-auth/` | Laravel: register / login / reset password / profile (Sanctum tokens, MySQL `medical_chat`) | `php artisan migrate` then `php artisan serve` |
| `backend-chat/` | Laravel: chats + messages, calls the ML API, translates to Arabic (SQLite) | `php artisan serve --port 8001` |
| `ml-api/` | FastAPI: `/symptoms`, `/diseases`, `/predict` (Random Forest, 44 symptoms, 10 diseases) | `python -m uvicorn main:app --reload` |
| `ml-model/` | RF training notebook, model files, Streamlit test app | `streamlit run app.py` |
| `datasets/` | Original Kaggle datasets | — |
| `docs/` | Final documentation (4 July), presentations, demo video | — |

Flow: frontend -> backend-auth (accounts) and frontend -> backend-chat -> ml-api (predictions).

## Status (checked 8 Dec 2026)
- ml-api: runs and predicts correctly.
- frontend: TypeScript check passes (0 errors).
- backend-auth / backend-chat: code reviewed, not run (no PHP in the test environment).

## Known issues to fix
- 🔴 `backend-chat/app/Http/Controllers/ChatController.php`: ML API ngrok URL is hard-coded; move it to `.env`.
- 🔴 `frontend/src/app/profile/ProfilePage.tsx`: loads `GET /api/profile`, which doesn't exist; backend has `GET /api/user`.
- 🔴 `ml-api/`: no `requirements.txt`; model was saved with scikit-learn 1.8.0, so pin that version.
- 🔴 `.env` files in both Laravel apps hold real secrets: never commit them.
- 🟡 Model confidence is low on some clear cases (e.g. fungal infection at 43%).
- 🟡 Chats are saved as `user_id = 1` instead of the logged-in user.
- 🟡 Email verification token is `sha1(email)`, which is guessable.
- 🟡 Verify-email page doesn't appear to call the backend; to check.
