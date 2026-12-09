# Backend API (Laravel 12)

Accounts and saved symptom checks. The only client of the ML API (`app/Services/MlApi.php`).
Start, test and setup: see the main [README](../README.md).

```powershell
composer install; copy .env.example .env; php artisan key:generate; php artisan migrate
php artisan serve --port 8000
php artisan test
```

## Endpoints (`routes/api.php`)
| Endpoint | Login | What |
|---|---|---|
| `POST /api/register`, `/api/login`, `/api/forgot-password`, `/api/reset-password`, `/api/email/resend` | – | Accounts (rate limited) |
| `GET /api/email/verify/{id}/{hash}` | signed link | Email verification |
| `GET /api/user`, `PUT /api/profile`, `DELETE /api/user`, `POST /api/logout` | yes | Profile; a new password needs `current_password` |
| `GET /api/symptoms` | – | All symptoms by body area (cached 1 hour) |
| `POST /api/symptoms/match` | yes | Free text → symptoms to confirm |
| `POST /api/checks` | yes | Run and save a check `{symptoms, lang}` |
| `POST /api/checks/next-question` | yes | The most useful follow-up question |
| `GET /api/checks`, `GET /api/checks/{id}` | yes | History (20 per page) and one result, only the user's own |
| `DELETE /api/checks/{id}`, `DELETE /api/checks` | yes | Delete one or all |

The older `/api/chat/*` endpoints and `/api/test-ai` are no longer used by the website; they stay until the final cleanup.

Errors from the ML API come back as 422 (symptoms not recognised, with the ML API's message in the request's
language) or 503 (service unavailable; the website shows its own translated message).

`GET /` only answers `{"name": "AI Doctor API", ...}`. Emails are saved in lower case, so capitals never matter.
Verification and reset emails are in English and Arabic (`resources/views/emails/`).

## Settings (`.env`)
`ML_API_URL`, `ML_API_TIMEOUT`, `FRONTEND_URL` (CORS and links in emails), `SANCTUM_EXPIRATION` (token lifetime,
minutes), `MAIL_*` (with `MAIL_MAILER=log`, emails are written to `storage/logs/laravel.log`).
`HASH_DRIVER` / `ARGON_MEMORY` (passwords use Argon2id, `config/hashing.php`), `TRUSTED_PROXIES` (behind a host's proxy; read in `config/app.php`).

For the public website, start from `.env.production.example` (debug off, real addresses, SMTP, private ML API).
Every answer carries safe browser headers (`app/Http/Middleware/SecurityHeaders.php`).
