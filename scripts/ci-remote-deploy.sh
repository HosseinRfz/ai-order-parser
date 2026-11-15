#!/usr/bin/env bash
# Runs ON the server (invoked by GitHub Actions over SSH).
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/ai-order-parser}"
BRANCH="${BRANCH:-without-embedding}"
PUBLIC_REPO_URL="https://github.com/HosseinRfz/ai-order-parser.git"
REPO_URL="${REPO_URL:-$PUBLIC_REPO_URL}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required on the server." >&2
  exit 1
fi

mkdir -p "$(dirname "$APP_DIR")"
if [[ -d "$APP_DIR" && ! -d "$APP_DIR/.git" ]]; then
  rm -rf "$APP_DIR"
fi
if [[ ! -d "$APP_DIR/.git" ]]; then
  git clone -b "$BRANCH" "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
git remote set-url origin "$REPO_URL"
git fetch --prune origin
git checkout "$BRANCH"
git reset --hard "origin/$BRANCH"
git remote set-url origin "$PUBLIC_REPO_URL"

: "${SECRET_KEY:?SECRET_KEY is required}"
: "${DB_PASSWORD:?DB_PASSWORD is required}"
: "${ALLOWED_HOSTS:?ALLOWED_HOSTS is required}"
: "${FRONTEND_URL:?FRONTEND_URL is required}"

umask 077
cat > .env <<EOF
DEBUG=False
SECRET_KEY=${SECRET_KEY}
DB_NAME=${DB_NAME:-ai_order_db}
DB_USER=${DB_USER:-ai_order_user}
DB_PASSWORD=${DB_PASSWORD}
DB_HOST=db
DB_PORT=5432
ALLOWED_HOSTS=${ALLOWED_HOSTS}
CSRF_TRUSTED_ORIGINS=${CSRF_TRUSTED_ORIGINS:-${FRONTEND_URL}}
CORS_ALLOWED_ORIGINS=${CORS_ALLOWED_ORIGINS:-${FRONTEND_URL}}
VITE_API_BASE=/api/v1
APP_PORT=${APP_PORT:-80}
WEB_CONCURRENCY=${WEB_CONCURRENCY:-3}
FRONTEND_URL=${FRONTEND_URL}
DEFAULT_FROM_EMAIL=${DEFAULT_FROM_EMAIL:-noreply@orderparse.local}
EMAIL_BACKEND=${EMAIL_BACKEND:-django.core.mail.backends.console.EmailBackend}
EMAIL_HOST=${EMAIL_HOST:-}
EMAIL_PORT=${EMAIL_PORT:-587}
EMAIL_HOST_USER=${EMAIL_HOST_USER:-}
EMAIL_HOST_PASSWORD=${EMAIL_HOST_PASSWORD:-}
EMAIL_USE_TLS=${EMAIL_USE_TLS:-True}
DEEPSEEK_API_KEY=${DEEPSEEK_API_KEY:-}
EOF
chmod 600 .env

docker compose up --build -d
docker compose ps

echo "Waiting for HTTP..."
for _ in $(seq 1 30); do
  code="$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1/ || true)"
  if [[ "$code" == "200" || "$code" == "304" ]]; then
    echo "Frontend OK ($code)"
    break
  fi
  sleep 2
done

login_code="$(
  curl -sS -o /dev/null -w '%{http_code}' \
    -X POST http://127.0.0.1/api/v1/auth/login/ \
    -H 'Content-Type: application/json' \
    -d '{"username":"__health__","password":"__health__"}' || true
)"
echo "Login endpoint HTTP ${login_code} (401/400 expected)"
