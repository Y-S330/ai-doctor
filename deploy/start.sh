#!/bin/bash
# Starts AI Doctor's backend and private ML API in one container (Hugging Face Space).
# LINKED: Dockerfile (settings, user 1000), deploy/db_backup.py (keeps the database between restarts).
set -e
cd /app/backend

# Laravel's secret key: APP_SECRET is 32 random bytes in base64, made once with the PowerShell line in deploy/README.md.
if [ -z "$APP_KEY" ]; then
  php -r 'exit(strlen((string) base64_decode((string) getenv("APP_SECRET"), true)) === 32 ? 0 : 1);' \
    || { echo "APP_SECRET must be 32 random bytes in base64 (deploy/README.md)"; exit 1; }
  export APP_KEY="base64:${APP_SECRET}"
fi
# The API's own address (used in the email links): Hugging Face tells it in SPACE_HOST.
export APP_URL="${APP_URL:-https://${SPACE_HOST}}"

# 1. The database: last copy from the private backup (or a new empty one), then new tables only.
/opt/ml-venv/bin/python /app/deploy/db_backup.py restore
touch "$DB_DATABASE"
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache

# 2. ML API, private: only 127.0.0.1, so only this backend reaches it (ML_API_URL in the Dockerfile).
/opt/ml-venv/bin/python -m uvicorn main:app --app-dir /app/ml-api --host 127.0.0.1 --port 8002 &

# 3. Wait until the ML API answers, so the first visitor does not get an error.
for _ in $(seq 1 30); do
  php -r 'exit(@file_get_contents("http://127.0.0.1:8002/health") === false ? 1 : 0);' && break
  sleep 1
done

# 4. Database backup every minute (when something changed), and once more when the Space stops.
/opt/ml-venv/bin/python /app/deploy/db_backup.py watch &
BACKUP=$!
trap 'kill -TERM $BACKUP 2>/dev/null; wait $BACKUP; exit 0' TERM INT

# 5. The API on the port Hugging Face expects (PORT=7860). If a part stops, the container stops and restarts.
frankenphp php-server --root public --listen "0.0.0.0:${PORT:-7860}" &
wait -n
exit 1
