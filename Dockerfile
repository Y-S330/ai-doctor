# AI Doctor backend + ML API in ONE container, for a free Hugging Face Space (Docker). Step by step: deploy/README.md.
# The ML API listens only on 127.0.0.1 inside this container, so nothing outside can reach it (private for free).
# PHP 8.3 (same as development) served by FrankenPHP. Debian trixie gives Python 3.13 (numpy needs 3.12 or newer).
# LINKED: deploy/start.sh starts everything; deploy/db_backup.py keeps the database; deploy/upload-to-hf.py uploads this.
FROM dunglas/frankenphp:1.14-php8.3-trixie

# (setcap -r: the server runs as a normal user on a high port, so it needs no special rights.)
RUN install-php-extensions pdo_pgsql pdo_sqlite intl zip opcache \
 && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv libcap2-bin \
 && rm -rf /var/lib/apt/lists/* \
 && setcap -r /usr/local/bin/frankenphp

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# ML API: its own Python environment with only what it needs to run (the test tools are left out),
# plus huggingface_hub for the database backup.
COPY ml-api/requirements.txt ml-api/requirements.txt
RUN grep -E '^(fastapi|uvicorn|numpy|pydantic)' ml-api/requirements.txt > /tmp/run-requirements.txt \
 && echo 'huggingface_hub==2.6.0' >> /tmp/run-requirements.txt \
 && python3 -m venv /opt/ml-venv \
 && /opt/ml-venv/bin/pip install --no-cache-dir -r /tmp/run-requirements.txt
COPY ml-api/ ml-api/
COPY ml-model/model/ ml-model/model/

# Backend: PHP packages first (kept between builds while composer.lock is unchanged), then the code.
COPY backend/composer.json backend/composer.lock backend/
RUN cd backend && composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist
COPY backend/ backend/
RUN cd backend \
 && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache database \
 && composer dump-autoload --no-dev --optimize --no-interaction

COPY deploy/start.sh /usr/local/bin/start-ai-doctor
COPY deploy/db_backup.py /app/deploy/db_backup.py
RUN chmod +x /usr/local/bin/start-ai-doctor

# Hugging Face runs the container as user 1000: give it the folders it writes to.
RUN useradd -m -u 1000 user \
 && mkdir -p /data /config \
 && chown -R 1000:1000 /app/backend/storage /app/backend/bootstrap/cache /app/backend/database /data /config
USER 1000

# Fixed for this container; secrets and site-specific values are set in the Space's settings (deploy/README.md).
ENV PORT=7860 \
    HOME=/home/user \
    HF_HOME=/tmp/hf \
    APP_NAME="AI Doctor" \
    APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    DB_CONNECTION=sqlite \
    DB_DATABASE=/app/backend/database/database.sqlite \
    CACHE_STORE=file \
    SESSION_DRIVER=array \
    QUEUE_CONNECTION=sync \
    TRUSTED_PROXIES=* \
    MAIL_MAILER=gmail_script \
    ML_API_URL=http://127.0.0.1:8002

EXPOSE 7860
CMD ["start-ai-doctor"]
