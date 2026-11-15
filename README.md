# ai-order-parser

Multi-store platform for order intake and management — manual, CSV, and AI.

## Structure

- `backend/` — Django REST API (JWT, orders, products, file upload, AI extraction)
- `frontend/` — React UI (Vite + TypeScript + Tailwind)

## Backend

```bash
cd backend
# .env with SECRET_KEY, DEBUG, DB_*, and DEEPSEEK_API_KEY
source ../venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

API base: `http://127.0.0.1:8000/api/v1/`

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://127.0.0.1:5173` and proxies `/api` to the backend.

## Docker deploy (local or VPS)

```bash
cp .env.example .env
# Required: SECRET_KEY, DB_PASSWORD
# Recommended: DEEPSEEK_API_KEY, ALLOWED_HOSTS, CSRF/CORS origins, FRONTEND_URL
# Production email reset: set SMTP (EMAIL_BACKEND=smtp + EMAIL_HOST/…)

docker compose up --build -d
# or: bash scripts/server-deploy.sh
```

App: `http://SERVER_IP` (or `APP_PORT`)  
API via nginx: `/api/v1/` · Admin: `/admin/` · Uploads: `/media/`

Services: `db` (Postgres), `backend` (Gunicorn + Tesseract), `frontend` (nginx SPA + reverse proxy).

### Server checklist (manual)

1. Install Docker Engine + Compose plugin on the VPS  
2. Clone the repo (`without-embedding` branch if needed)  
3. Create `.env` from `.env.example` with production values  
4. Open firewall port `80` (and `443` if you add TLS later)  
5. Run `bash scripts/server-deploy.sh`  
6. Put a TLS reverse proxy (Caddy/Nginx) in front for HTTPS when you have a domain

### GitHub Actions deploy (recommended)

Workflow: `.github/workflows/deploy.yml` (runs on push to `without-embedding` and manually).

1. Generate a deploy key: `bash scripts/bootstrap-deploy-key.sh`  
2. Add the **public** key to the server `~/.ssh/authorized_keys`  
3. In GitHub → **Settings → Secrets and variables → Actions** add:

| Secret | Example |
|--------|---------|
| `DEPLOY_HOST` | `87.107.128.41` |
| `DEPLOY_PORT` | `32489` |
| `DEPLOY_USER` | `root` |
| `DEPLOY_SSH_KEY` | contents of `.deploy-keys/github_actions_deploy` |
| `SECRET_KEY` | long random string |
| `DB_PASSWORD` | strong DB password |
| `ALLOWED_HOSTS` | `87.107.128.41,localhost,127.0.0.1,backend` |
| `FRONTEND_URL` | `http://87.107.128.41` |
| `CSRF_TRUSTED_ORIGINS` | `http://87.107.128.41` |
| `CORS_ALLOWED_ORIGINS` | `http://87.107.128.41` |
| `DEEPSEEK_API_KEY` | your API key |
| `DB_NAME` / `DB_USER` | optional (defaults in workflow) |

4. Create a GitHub **Environment** named `production` (optional protection rules)  
5. Push to `without-embedding` or run **Actions → Deploy production → Run workflow**

## UI features

- JWT register / login (store creation is optional)
- Create a store anytime; manage members and roles (owner can add admins)
- Product catalog
- Manual orders, draft editing, confirm (admin+)
- Smart intake: CSV / image / PDF upload and free-text extraction
