#!/bin/bash
# Starts AI Doctor's backend and private ML API in one container (any container host). LINKED: Dockerfile.
set -e
cd /app/backend

# Laravel's secret key: APP_SECRET is 32 random bytes in base64, made once with the PowerShell line in deploy/README.md.
if [ -z "$APP_KEY" ]; then
  php -r 'exit(strlen((string) base64_decode((string) getenv("APP_SECRET"), true)) === 32 ? 0 : 1);' \
    || { echo "APP_SECRET must be 32 random bytes in base64 (deploy/README.md)"; exit 1; }
  export APP_KEY="base64:${APP_SECRET}"
fi

# The API's own address (email links): set APP_URL, or Render tells it in RENDER_EXTERNAL_URL.
export APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}"

# 1. New database tables only (existing accounts and checks are kept), then cached settings for speed.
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

# 4. The API on the host's port (PORT, 8080 by default). If either part stops, the container stops and is restarted.
frankenphp php-server --root public --listen "0.0.0.0:${PORT:-8080}" &
wait -n
exit 1
