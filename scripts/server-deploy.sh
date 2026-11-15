#!/usr/bin/env bash
set -euo pipefail

# Run on the server from the project root:
#   bash scripts/server-deploy.sh

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env — copy and edit first:"
  echo "  cp .env.example .env && nano .env"
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Install Docker Engine + Compose plugin, then retry."
  exit 1
fi

echo "Building and starting services..."
docker compose pull db || true
docker compose up --build -d

echo
echo "Status:"
docker compose ps

echo
echo "Recent backend logs:"
docker compose logs --tail=40 backend || true

echo
echo "Done. Open http://SERVER_IP (or your domain)."
echo "Useful commands:"
echo "  docker compose logs -f"
echo "  docker compose restart backend"
echo "  docker compose down"
