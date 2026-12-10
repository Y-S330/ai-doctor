# AI Doctor backend + ML API in ONE container, for a free host (Render). Step by step: deploy/README.md.
# The ML API listens only on 127.0.0.1 inside this container, so nothing outside can reach it (private for free).
# PHP 8.3 (same as development) served by FrankenPHP. Debian trixie gives Python 3.13 (numpy needs 3.12 or newer).
# LINKED: deploy/start.sh starts both parts; render.yaml points here.
FROM dunglas/frankenphp:1.14-php8.3-trixie

RUN install-php-extensions pdo_pgsql pdo_sqlite intl zip opcache \
 && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv \
 && rm -rf /var/lib/apt/lists/*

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

# Fixed for this container; everything secret or site-specific is set on the host (render.yaml).
ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    CACHE_STORE=file \
    SESSION_DRIVER=array \
    QUEUE_CONNECTION=sync \
    ML_API_URL=http://127.0.0.1:8002

CMD ["start-ai-doctor"]
