# AI Doctor (MediGuide AI) — main project

The working code. Older versions, duplicates and the old TF-IDF model are in `../extra`.
Every move is listed in `../MOVE_LOG.csv` (old path -> new path). Nothing was deleted.

## Parts

| Folder | What it is | Port |
|---|---|---|
| `frontend/` | Next.js 16 web app | 3000 |
| `backend/` | Laravel 12 API: accounts (register, signed email verification, login, password reset, profile) **and** chats/predictions. Sanctum tokens, SQLite for local dev | 8000 |
| `ml-api/` | FastAPI: `/symptoms`, `/diseases`, `/predict` (Random Forest, 44 symptoms, 10 diseases; built-in Arabic with `lang: "ar"`) | 8002 |
| `ml-model/` | RF training notebook, model files, Streamlit test app | — |
| `datasets/` | Original Kaggle datasets (the 182 MB augmented CSV is not in git) | — |
| `docs/` | Final documentation (4 July), presentations, demo video | — |
| `scripts/` | `test-api.ps1`: 28-check end-to-end API test | — |

Flow: frontend -> backend -> ml-api.

## Run locally (Windows)

Needs PHP 8.2+ (with curl, fileinfo, mbstring, openssl, pdo_sqlite, zip, intl and a CA bundle), Composer, Node 20+, Python 3.11+.

```powershell
# 1. ML API
cd ml-api; python -m venv venv; .\venv\Scripts\pip install -r requirements.txt
.\venv\Scripts\python -m uvicorn main:app --port 8002

# 2. Backend (first time: copy .env.example to .env, then key:generate)
cd backend; composer install; php artisan key:generate; php artisan migrate
php artisan serve --port 8000

# 3. Frontend (first time: copy .env.example to .env.local)
cd frontend; npm install; npm run dev
```

Tests (backend started with `MAIL_MAILER=log` so emails land in `backend/storage/logs/laravel.log`):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test-api.ps1
```

## Status (8 Dec 2026)
- Step 0–2 of the fix plan done: one backend, chats belong to the logged-in user, signed email verification,
  secure password reset tokens, rate limits, Arabic results without online translation, `.env.example` files.
- Tested end to end: API test script (28/28) and in the browser (register → verify → login → analyze EN/AR → profile → logout).

## Still to do
- 🟡 Model confidence is low on some cases (fungal infection: 43% with 3 matching symptoms, 24% with 2). Step 3.
- 🟡 `start-all.bat` to start every service. Step 3.
- 🟡 Deploy as a public website (last step).
