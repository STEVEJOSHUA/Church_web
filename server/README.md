# Church Management API

FastAPI backend for the church management application. It exposes a REST API under `/api`, uses MongoDB for persistence, JWT access and refresh tokens for authentication, and serves uploaded images from `/uploads`.

## Requirements

- Python 3.11+ recommended
- MongoDB 4.4+ (local or Atlas)

## Setup

1. Create a virtual environment and install dependencies:

   ```bash
   cd server
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. Configure environment variables. The app loads **`server/.env`** first (recommended), then optional `server/env` if present (later files override earlier). You can also set the same variables in the process environment. Paths are resolved relative to the current working directory when the app starts, so run commands from the `server` folder or place `.env` accordingly.

   | Variable | Purpose |
   |----------|---------|
   | `MONGODB_URL` | MongoDB connection string (default `mongodb://localhost:27017`) |
   | `MONGODB_DB_NAME` | Database name (default `church_db`) |
   | `JWT_SECRET_KEY` | Secret for signing JWTs; **required in production**, min 32 characters. If omitted in development, a random key is generated (sessions reset on restart). |
   | `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | Access token lifetime |
   | `JWT_REFRESH_TOKEN_EXPIRE_DAYS` | Refresh token lifetime |
   | `CORS_ORIGINS` | Comma-separated list or JSON array of allowed browser origins |
   | `DEBUG` | `true` / `false`; verbose errors when `true` |
   | `ENVIRONMENT` | `development` or `production` (affects CORS and JWT validation strictness) |
   | `UPLOAD_DIR` | Filesystem folder for uploaded images (default `uploads`) |
   | `MAX_UPLOAD_BYTES` | Max upload size per file |
   | `PUBLIC_BASE_URL` | Public origin of this API, used in uploaded file URLs (e.g. `https://api.example.com`). Must match what browsers use to load images. |
   | `HOST` / `PORT` | Bind address for Uvicorn |

   Example `.env` for local development:

   ```env
   MONGODB_URL=mongodb://localhost:27017
   MONGODB_DB_NAME=church_db
   JWT_SECRET_KEY=change-me-to-a-long-random-string-at-least-32-chars
   DEBUG=true
   ENVIRONMENT=development
   PUBLIC_BASE_URL=http://127.0.0.1:8000
   CORS_ORIGINS=http://localhost:8080,http://localhost:5173
   ```

3. Run the API from the `server` directory:

   ```bash
   python main.py
   ```

   This binds to `HOST` from settings (default `0.0.0.0`) on port **8000**, without auto-reload. For development with reload you can still use:

   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

   - API root: [http://127.0.0.1:8000](http://127.0.0.1:8000)
   - OpenAPI docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
   - Health check: `GET /health`

## API overview

| Prefix | Area |
|--------|------|
| `/api/auth` | Admin login, member login, refresh, logout |
| `/api/users` | User accounts (admin-only list/create/update; `GET /api/users/me` for current user) |
| `/api/people` | People directory |
| `/api/households` | Households |
| `/api/groups` | Groups and membership |
| `/api/events` | Events |
| `/api/attendance` | Attendance |
| `/api/tasks` | Tasks |
| `/api/announcements` | Announcements |
| `/api/blessings` | Blessing / prayer requests |
| `/api/dashboard` | Admin and member dashboard stats |
| `/api/settings` | Church settings |
| `/api/uploads` | Multipart uploads (requires auth; purpose-based rules) |

Static files are mounted at `/uploads` (same folder as `UPLOAD_DIR`).

## Authentication model

- All accounts live in the **`users`** collection.
- Boolean **`admin`**: `true` may use the admin portal; `false` may use the member portal if **`personId`** points to a `people` document.
- **`POST /api/auth/admin/login`** rejects non-admin users; **`POST /api/auth/user/login`** rejects admins and users without `personId`.
- Legacy documents may still have `role: "admin"`; the server treats them as admin until you run the migration below.

## Data and migrations

- **`scripts/migrate_user_admin_flag.py`** — Sets `admin` from legacy `role` / `admin` fields on existing users.
- **`scripts/migrate_static_data.py`** — One-off bulk import of bundled static demo data (expects a clean database; review before running).
- **`seed_complete_data.py`** — Seeds a richer demo dataset (run from `server` with `python seed_complete_data.py` after checking the script).
- **`create_users.py`** — Creates demo users linked to people.
- **`seed_test_data.py`** — Test-oriented seed data.

Run scripts from the `server` directory with `python scripts/<script>.py` or `python <script>.py` as appropriate. Ensure `MONGODB_URL` and `MONGODB_DB_NAME` match your environment.

## Project layout

- `main.py` — FastAPI app, CORS, routers, static mount
- `config/` — Settings, database, security helpers
- `routes/` — HTTP routers
- `services/` — Business logic and Mongo access
- `schemas/` — Pydantic request/response models
- `utils/` — Dependencies (current user, admin), authz helpers

## Production notes

- Set a stable **`JWT_SECRET_KEY`** and **`PUBLIC_BASE_URL`**.
- Set **`CORS_ORIGINS`** to your real frontend origin(s).
- Set **`ENVIRONMENT=production`** so missing CORS configuration fails fast.
- Place **`UPLOAD_DIR`** on persistent storage and ensure the process can read and write it.
