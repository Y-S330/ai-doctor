#!/bin/bash
# Starts AI Doctor's backend and private ML API in one container (Render). LINKED: Dockerfile, render.yaml.
set -e
cd /app/backend

# Laravel's secret key: Render makes a random 32-byte value (APP_SECRET, base64) that nobody has to copy.
if [ -z "$APP_KEY" ]; then
  php -r 'exit(strlen((string) base64_decode((string) getenv("APP_SECRET"), true)) === 32 ? 0 : 1);' \
    || { echo "APP_SECRET must be 32 random bytes in base64 (render.yaml: generateValue)"; exit 1; }
  export APP_KEY="base64:${APP_SECRET}"
fi
# The API's own address: Render tells it in RENDER_EXTERNAL_URL (used in the email-verification links).
export APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}"

# 1. ML API, private: only 127.0.0.1, so only this backend reaches it (ML_API_URL in the Dockerfile).
/opt/ml-venv/bin/python -m uvicorn main:app --app-dir /app/ml-api --host 127.0.0.1 --port 8002 &

# 2. New database tables only (existing accounts and checks are kept), then cached settings for speed.
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache

# 3. Wait until the ML API answers, so the first visitor does not get an error.
for _ in $(seq 1 30); do
  php -r 'exit(@file_get_contents("http://127.0.0.1:8002/health") === false ? 1 : 0);' && break
  sleep 1
done

# 4. The API on the port the host gives (PORT). If either part stops, the container stops and the host restarts it.
frankenphp php-server --root public --listen "0.0.0.0:${PORT:-8000}" &
wait -n
exit 1
