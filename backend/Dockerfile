# Production container image for KeepSell's backend.
FROM python:3.12-slim

# Faster, cleaner Python in containers.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

# System libs needed by psycopg2 (Postgres) and Pillow (images).
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies first (better build caching).
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# App code.
COPY . .

# Gather admin/static files into STATIC_ROOT (served by WhiteNoise).
RUN python manage.py collectstatic --noinput || true

# The host provides $PORT; default to 8000 for local runs.
ENV PORT=8000
EXPOSE 8000

CMD gunicorn config.wsgi --bind 0.0.0.0:$PORT --workers 3
