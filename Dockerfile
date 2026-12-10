# AI Doctor backend + ML API in ONE container, for any container host (Render, Azure, Back4app...). Step by step: deploy/README.md.
# The ML API listens only on 127.0.0.1 inside this container, so nothing outside can reach it (private for free).
# PHP 8.3 (same as development) served by FrankenPHP. Debian trixie gives Python 3.13 (numpy needs 3.12 or newer).
# Sized for a 256 MB free plan: small opcache, lighter password hashing (OWASP's recommended minimum: 19 MiB, 2 passes).
# LINKED: deploy/start.sh starts everything; the database is Neon Postgres (DB_URL in the host's settings).
FROM dunglas/frankenphp:1.14-php8.3-trixie

# (setcap -r: the server runs as a normal user on a high port, so it needs no special rights.)
RUN install-php-extensions pdo_pgsql intl zip opcache \
 && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && printf 'opcache.memory_consumption=32\nopcache.interned_strings_buffer=8\nmemory_limit=96M\n' > "$PHP_INI_DIR/conf.d/zz-small.ini" \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv libcap2-bin \
 && rm -rf /var/lib/apt/lists/* \
 && setcap -r /usr/local/bin/frankenphp

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# ML API: its own Python environment with only what it needs to run (the test tools are left out).
COPY ml-api/requirements.txt ml-api/requirements.txt
RUN grep -E '^(fastapi|uvicorn|numpy|pydantic)' ml-api/requirements.txt > /tmp/run-requirements.txt \
 && python3 -m venv /opt/ml-venv \
 && /opt/ml-venv/bin/pip install --no-cache-dir -r /tmp/run-requirements.txt
COPY ml-api/ ml-api/
COPY ml-model/model/ ml-model/model/

# Backend: PHP packages first (kept between builds while composer.lock is unchanged), then the code.
COPY backend/composer.json backend/composer.lock backend/
RUN cd backend && composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist
COPY backend/ backend/
RUN cd backend \
 && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
 && composer dump-autoload --no-dev --optimize --no-interaction

COPY deploy/start.sh /usr/local/bin/start-ai-doctor
RUN chmod +x /usr/local/bin/start-ai-doctor

# Run as a normal user (not root): it only needs to write Laravel's caches and the web server's own files.
RUN useradd -m -u 1000 app \
 && mkdir -p /data /config \
 && chown -R app:app /app/backend/storage /app/backend/bootstrap/cache /data /config
USER app

# Fixed for this container; secrets and site addresses are set in the host's settings (deploy/README.md).
# DB_PERSISTENT: keep the Neon connection open between requests (LINKED: 'pgsql' in backend/config/database.php);
# a DB_PERSISTENT=false variable on the host turns it off again.
ENV PORT=8080 \
    APP_NAME="AI Doctor" \
    APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    DB_CONNECTION=pgsql \
    DB_PERSISTENT=true \
    CACHE_STORE=file \
    SESSION_DRIVER=array \
    QUEUE_CONNECTION=sync \
    TRUSTED_PROXIES=* \
    MAIL_MAILER=gmail_script \
    ARGON_MEMORY=19456 \
    ARGON_TIME=2 \
    ML_API_URL=http://127.0.0.1:8002

EXPOSE 8080
CMD ["start-ai-doctor"]
