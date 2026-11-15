#!/usr/bin/env bash
# Local helper: generate a deploy SSH key (do NOT commit the private key).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/.deploy-keys"
mkdir -p "$DIR"
KEY="$DIR/github_actions_deploy"

if [[ -f "$KEY" ]]; then
  echo "Key already exists: $KEY"
else
  ssh-keygen -t ed25519 -C "github-actions-deploy" -f "$KEY" -N ""
  echo "Generated $KEY"
fi

echo
echo "1) Add this PUBLIC key to the server:"
echo "   mkdir -p ~/.ssh && chmod 700 ~/.ssh"
echo "   echo '$(cat "$KEY.pub")' >> ~/.ssh/authorized_keys"
echo "   chmod 600 ~/.ssh/authorized_keys"
echo
echo "2) In GitHub → Settings → Secrets and variables → Actions, create:"
echo "   DEPLOY_HOST, DEPLOY_PORT, DEPLOY_USER, DEPLOY_SSH_KEY (private key contents)"
echo "   SECRET_KEY, DB_PASSWORD, ALLOWED_HOSTS, FRONTEND_URL, ..."
echo
echo "Private key path (paste into DEPLOY_SSH_KEY secret):"
echo "  $KEY"
