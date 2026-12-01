# Church Portal (frontend)

React single-page app with three portals that share one installable web app:

| Portal | Path | For |
|---|---|---|
| Landing | `/` | Choose a portal, see service times, install the app |
| Members | `/user/*` | Profile, household, family tree, events and RSVP, groups, tasks, prayer requests |
| Volunteers | `/volunteer/*` | Only the areas granted by an administrator (e.g. attendance check-in) |
| Church office | `/admin/*` | People, households, marriages, areas, groups, events, attendance, tasks, announcements, prayer requests, volunteers, settings |

It is an installable **PWA**: Chrome/Edge on Android and desktop show **Install app**, iPhone users get Add-to-Home-Screen instructions, and members can turn on **push notifications** per device (bell menu, account menu or Profile page).

Stack: React 18, TypeScript, Vite 5, React Router, TanStack Query, Tailwind + shadcn/ui.

## Configure

```bash
cd client
npm ci
cp .env.example .env.production
```

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `https://api.yourchurch.org/api` | Backend URL (must end in `/api`) |
| `VITE_APP_NAME` | `St. Thomas Church` | Name used for the browser tab, installed app and home-screen icon |
| `VITE_APP_SHORT_NAME` | `St. Thomas` | Label under the home-screen icon (optional) |
| `VITE_DEVELOPER_URL` | `https://astraalis.ai` | Website link on the *Developed by* page (optional) |
| `VITE_DEVELOPER_EMAIL` | `hello@astraalis.ai` | Contact on the *Developed by* page (optional) |

The church name shown inside the app comes from **Settings → Church Information** and can be changed without rebuilding.

## Develop

```bash
npm run dev          # http://localhost:8040 (expects the API on http://localhost:8050)
npm run lint
npx tsc -p tsconfig.app.json --noEmit
```

## Build and deploy

```bash
npm run build        # outputs dist/
```

Serve `dist/` over **HTTPS** (required for install and notifications). Any static host works; two rules are mandatory:

1. Unknown paths must return `index.html` (single-page app routing).
2. `sw.js` and `manifest.webmanifest` must not be cached long-term, so updates reach installed apps.

nginx example (same EC2 instance as the API is fine):

```nginx
server {
    server_name app.yourchurch.org;
    root /opt/church/client/dist;

    location = /sw.js { add_header Cache-Control "no-cache"; try_files $uri =404; }
    location = /manifest.webmanifest { add_header Cache-Control "no-cache"; try_files $uri =404; }
    location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }
    location / { try_files $uri /index.html; }
}
```

Then `sudo certbot --nginx -d app.yourchurch.org`, and add `https://app.yourchurch.org` to `CORS_ORIGINS` in the backend `.env`.

For S3 + CloudFront: set the error document / 403 and 404 responses to `/index.html` (status 200) and give `sw.js` a `Cache-Control: no-cache` header.

## First sign-in

1. Open the site and choose **Church Office**.
2. Sign in with the administrator created by `server/create_admin.py`.
3. **Settings → Church Information**: church name, contact details, service times.
4. **People**: add members. Tick *Allow sign-in to the member portal* to give someone a login (they sign in with a one-time code sent to their mobile or email).
5. **Volunteers**: pick a person and tick the areas they may view or manage.

## Branding and legal pages

- **Developer logo:** replace `public/astraalis-logo.svg` with the real Astraalis AI logo (keep the file name; a square SVG works best, or change the two `<img>` tags in `src/components/SiteFooter.tsx` and `src/pages/legal/DevelopedBy.tsx` if you use PNG).
- **Church icon:** replace `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (keep sizes) and `favicon.svg`.
- **Legal pages:** `/privacy`, `/terms`, `/data-protection`, `/cookies`, `/accessibility` and `/developed-by` are linked from every footer and sign-in screen. Church name, email, phone and address are filled in automatically from **Settings → Church Information**. The text is written for a church in India (DPDP Act 2023); have it reviewed by the church's legal adviser before going live and update `LEGAL_LAST_UPDATED` in `src/pages/legal/legalInfo.ts` after any change.
- **Theme:** light by default for everyone; users can switch to dark with the moon button.

## Tests

```bash
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end browser tests (Playwright) – see ../TEST_CASES.md
```

End-to-end tests need the API (in development mode with `OTP_DELIVERY_MODE=console`) and this app running with demo data; see `../TEST_CASES.md`.
