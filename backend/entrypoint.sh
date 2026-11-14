#!/bin/sh
set -e

echo "Waiting for database..."
python <<'PY'
import os
import socket
import time

host = os.getenv("DB_HOST", "db")
port = int(os.getenv("DB_PORT", "5432"))

for _ in range(60):
    try:
        with socket.create_connection((host, port), timeout=2):
            break
    except OSError:
        time.sleep(1)
else:
    raise SystemExit(f"Database not reachable at {host}:{port}")
PY

python manage.py migrate --noinput
python manage.py collectstatic --noinput

workers="${WEB_CONCURRENCY:-3}"
exec gunicorn config.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers "$workers" \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -
