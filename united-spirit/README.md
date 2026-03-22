# United Spirit (Frontend)

React single-page application for the church management system. It provides two portals: **admin** (`/admin/*`) and **member** (`/user/*`), backed by the FastAPI server.

## Stack

- React 18, TypeScript, Vite 5
- React Router 6
- TanStack Query (React Query)
- Axios
- Tailwind CSS, shadcn/ui (Radix), Lucide icons

## Requirements

- Node.js 20+ recommended
- npm (or pnpm/yarn)

## Setup

```bash
cd united-spirit
npm install
```

## Configuration

The app talks to the API using a base URL that **must include the `/api` suffix** (e.g. `http://localhost:8000/api`).

### Environment files (Vite)

Vite only loads files that match the **current mode**. It does **not** use a generic `.env` name unless you add one; files in the project root are merged in this order (later overrides earlier):

| Command | Mode | Typical file for API URL |
|---------|------|---------------------------|
| `npm run dev` | `development` | **`.env.development`** (and `.env`, `.env.local`, `.env.development.local` if present) |
| `npm run build` | `production` | **`.env.production`** (and `.env`, `.env.local`, …) |
| `npm run build:deployment` | `deployment` | **`.env.deployment`** (and `.env`, `.env.local`, `.env.deployment.local` if present) |

This repo includes **`.env.development`** for local API and **`.env.deployment`** for production-style builds. Edit the URLs there; do not commit real secrets if the repo is shared.

Example:

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

If `VITE_API_BASE_URL` is missing or empty, the code falls back to `http://localhost:8000/api`.

**Uploaded images** are returned as absolute URLs from the server (`PUBLIC_BASE_URL` on the backend). For images to load in the browser, the API’s public URL and CORS settings must allow your frontend origin.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (default [http://localhost:8080](http://localhost:8080)) |
| `npm run build` | Production build (`production` mode; uses `.env.production` if present) |
| `npm run build:deployment` | Build with `deployment` mode (uses `.env.deployment`) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run test` | Run Vitest once |
| `npm run test:watch` | Vitest in watch mode |

## Using the app

1. Start MongoDB and the backend (see `../server/README.md`).
2. Set `VITE_API_BASE_URL` if the API is not at `http://localhost:8000/api`.
3. Run `npm run dev` and open the URL Vite prints (port **8080** by default).
4. Sign in:
   - **Admin:** `/admin/login` — account must have `admin: true` in the `users` collection.
   - **Member:** `/user/login` — account must have `admin: false` and a linked `personId`.

Session data (tokens, user id, admin flag, optional person id) is stored in `localStorage`.

## Routes (summary)

| Area | Admin path | Member path |
|------|------------|-------------|
| Dashboard | `/admin/dashboard` | `/user/dashboard` |
| People / roster | `/admin/people` | — |
| Households | `/admin/households` | `/user/household` |
| Family tree | `/admin/family-tree` | `/user/family-tree` |
| Groups | `/admin/groups` | `/user/groups` |
| Events | `/admin/events` | `/user/events` |
| Attendance | `/admin/attendance` | `/user/attendance` |
| Tasks | `/admin/tasks` | `/user/tasks` |
| Announcements | `/admin/announcements` | `/user/announcements` |
| Blessings | `/admin/blessings` | `/user/blessings` |
| Settings / users | `/admin/settings` | — |
| Profile | — | `/user/profile` |

## Project layout

- `src/App.tsx` — Router shell and protected routes
- `src/context/AuthContext.tsx` — Login, logout, session restore (including JWT `admin` claim when present)
- `src/api/` — Axios client, interceptors, and API modules (`auth`, `people`, `users`, `uploads`, etc.)
- `src/pages/` — Admin pages
- `src/pages/user/` — Member portal pages
- `src/components/` — Shared UI and layouts (`AdminLayout`, `UserLayout`, sidebar, etc.)
- `src/utils/constants.ts` — `VITE_API_BASE_URL`, endpoint paths, `API_ORIGIN` for uploads

## CORS

The backend must list your frontend origin in `CORS_ORIGINS` (for example `http://localhost:8080` when using the default Vite port). See the server README.

## Build output

`npm run build` emits static assets under `dist/`. Serve `dist/` with any static host or reverse proxy, and point `VITE_API_BASE_URL` at your deployed API at **build time** (Vite inlines env vars into the bundle).
