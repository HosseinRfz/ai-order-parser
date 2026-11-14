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

## Docker deploy

```bash
cp .env.example .env
# edit SECRET_KEY, DB_PASSWORD, DEEPSEEK_API_KEY, and hosts/origins

docker compose up --build -d
```

App: `http://localhost` (or `APP_PORT`)  
API via nginx: `/api/v1/` · Admin: `/admin/` · Uploads: `/media/`

Services: `db` (Postgres), `backend` (Gunicorn + Tesseract), `frontend` (nginx SPA + reverse proxy).

## UI features

- JWT register / login (store creation is optional)
- Create a store anytime; manage members and roles (owner can add admins)
- Product catalog
- Manual orders, draft editing, confirm (admin+)
- Smart intake: CSV / image / PDF upload and free-text extraction
