# Church App — Delivery Status

Legend: ✅ done and verified · ⚠️ known limitation · ⏳ to do

**Overall: ready for handover.** Set the env files, deploy the backend on EC2 and the frontend on any HTTPS static host (see `server/README.md` and `client/README.md`).

## Decisions
- Backend on **AWS EC2**, database **Amazon DynamoDB** (MongoDB fully removed).
- Uploads stay on the EC2 disk; baptism certificates are private and only downloadable through the API.
- No production data to migrate; `server/seed_static.py` provides demo data for testing.
- Visual effects kept on all portals.
- Installable PWA with Web Push notifications.

## Phase 0 — Safety
- ✅ Hardcoded admin password removed (`create_users.py` deleted; admin comes from `BOOTSTRAP_ADMIN_*` env via `create_admin.py`)
- ✅ Fresh JWT secret and VAPID keys in local `.env`; `.env.example` for server and client
- ✅ Uploads and test artefacts excluded from git (`.gitignore`), tracked upload removed from index

## Phase 1 — DynamoDB migration
- ✅ Data layer `server/config/database.py`: table per collection, auto-create, optimistic locking with retry
- ✅ `bson` / `motor` / `pymongo` removed everywhere (verified by grep)
- ✅ `create_admin.py`, `scripts/generate_vapid_keys.py`, `seed_static.py` ported

## Phase 2 — Backend fixes
- ✅ Access-control holes closed (accounts without a linked person could read any person / household / private event)
- ✅ Baptism certificates private
- ✅ Deactivation, password change and role change revoke existing sessions immediately
- ✅ Members can only change the status of their tasks; group tasks visible to group members
- ✅ JWT secret mandatory outside development
- ✅ Login throttling (429 after 5 failures in 5 minutes)
- ✅ RSVP: requires member record, respects private events and capacity, counts never negative
- ✅ Attendance de-duplicated and validated; check-in removal endpoint
- ✅ Deleting a person or household cleans every reference; head-of-household guard
- ✅ Group membership single source of truth
- ✅ Admins without a member record can publish (author name stored)
- ✅ Bad IDs → 404, validation errors → readable messages
- ✅ Event status computed from dates ("happening now" events stay visible for check-in)
- ✅ Write permission implies read permission (volunteer granted "Record attendance" can open attendance)
- ✅ Atomic "person + login" creation; user delete; last-admin and self-lockout guards; change-password endpoint
- ✅ Upload content verification, size caps, GZip, security headers

## Phase 3 — Push notifications + PWA
- ✅ Manifest (name from `VITE_APP_NAME`), 192/512/maskable icons, service worker (offline shell, push, notification click)
- ✅ Install button (Chrome/Edge prompt, iPhone instructions) on landing, login and inside the app
- ✅ Notification settings in the account menu, volunteer header and member Profile ("This device")
- ✅ Triggers: announcements, events, task assignment, new prayer request (admins), prayer reply (member)
- ✅ Logout removes the device subscription (shared family phones)

## Phase 4 — Frontend
- ✅ TypeScript errors 10 → 0, lint errors 19 → 0 (9 remaining warnings are shadcn dev-only fast-refresh notices)
- ✅ Landing page with portal choice and service times; "All portals" link on sign-in screens
- ✅ People form creates the member login in one request (no half-saved records); bulk import no longer invents placeholder emails
- ✅ Bulk import reads Excel directly, builds families from a `family` column + `role`, links married children to their parents' family (`parentFamily`), matches areas/groups by name, never invents missing data, and shows a check of every row before saving (re-importing skips people already added)
- ✅ Member IDs (M0001…): every new person gets one from an atomic counter (never edited or reused); **Member IDs** admin page with search, "details missing" filter, backfill button for older records and "Download for updating" (import layout with IDs filled)
- ✅ Two-round import: unknown last name / birth date / wedding date are saved empty and listed as "Details missing"; families without complete roles wait (people saved, family label kept) and are set up when the file is imported again; a row with a `memberId` (or same name + birth date) updates that person by filling only empty details, never overwriting office edits; same name without a birth date is flagged instead of added twice
- ✅ Volunteer permissions shown as plain-language View / Manage table and summary
- ✅ Change-password for every role; church name on sign-in screens from Settings
- ✅ Copy rewritten for a church audience; 62 form fields given proper accessible labels
- ✅ Routes code-split (pages load on demand, effects kept)
- ✅ Email / phone optional for children and households; event status picker simplified to Scheduled / Cancelled

## Phase 5 — Handover
- ✅ `server/README.md`: configuration, IAM policy, EC2 + systemd + nginx + HTTPS, tests, roles, notification matrix
- ✅ `client/README.md`: configuration, build, nginx / CloudFront deploy rules, first sign-in checklist
- ✅ Automated backend test suite (`cd server && pip install -r requirements-dev.txt && pytest`)

## Round 2 — audit, legal pages, branding, responsiveness, tests (22 Nov 2026)
- ✅ **Fresh install verified empty:** new database + `create_admin.py` → 1 user, every other table 0; no sample data in the frontend (removed last hardcoded church-name fallback)
- ✅ **"Black on full screen" fixed:** app followed the computer's dark mode; now light by default (dark still available). Backdrop recoloured to church navy/gold; low-contrast church name on dark sign-in fixed; headline animation starts visible
- ✅ **Legal pages:** Privacy Policy, Terms of Use, Data Protection (DPDP Act 2023), Cookies & Local Storage, Accessibility Statement – church contact details pulled from Settings
- ✅ Footer with legal links on landing, sign-in screens and all three portals; "By signing in you agree…" on sign-in
- ✅ **Bugs found and fixed in the audit:**
  - Households could only be created through Marriage → added "Add household"
  - Dashboard "Pending Tasks" always empty (`status=all` was treated literally) → fixed in API and dashboard
  - Dashboard "Recent Members" showed alphabetical last five → now newest by join date
  - People page called admin-only APIs for volunteers (403 errors) → calls gated by role
  - Households / Groups / Family Tree had blank empty states → helpful messages with next action
  - 42 leftover code comments removed; unused `Index` page deleted
- ✅ **Responsive:** 12 screen sizes (320 px phone → 4K) × all pages: no overflow; content centred and capped at 1680 px on very wide screens
- ✅ **Tests:** backend 27 → 48, frontend unit 1 placeholder → 11 real, new end-to-end suite 37 tests; catalogue in `TEST_CASES.md`

## Round 3 – serverless AWS deployment and password-free sign-in (1 Dec 2026)
- ✅ **Hosting:** CloudFront + S3 (website), API Gateway + Lambda (API), DynamoDB (data, kept), S3 (uploads) in Mumbai; one HTTPS URL; infrastructure as code in `infra/` (`church-stack.yaml`, `deploy.py`, `README.md`)
- ✅ **OTP-only sign-in** on all three portals: 6-digit code by SMS (Amazon SNS, DLT-ready) with email fallback (Amazon SES); 5-minute expiry, 5 wrong tries, 60 s resend wait, 5 codes/hour, per-network limit; same response for unknown accounts (no membership leaks); codes stored only as HMAC hashes
- ✅ Passwords removed everywhere (sign-in, People form, Volunteers, Settings, profile, import template, legal pages); admins create logins with an "Allow sign-in" switch; Settings accounts gained an email field for codes
- ✅ Emergency sign-in script `server/scripts/issue_login_code.py`; API rejects requests that bypass CloudFront (origin secret header)
- ✅ Fixed: Lambda temporary credentials (session token) are now passed to every AWS client; wrong-code errors no longer show "Session expired"
- ✅ **Tests:** backend 48 → 57, frontend unit 11, end-to-end 37 → 38 – all passing

## Known limitations
- ⚠️ **SMS codes are off** until the church's DLT registration is done and AWS raises the account's SMS limit (support case). Until then codes go by email, so every person who should sign in needs an email on file.
- ⚠️ **SES sandbox:** until AWS grants production access, email codes only reach verified addresses.
- ⚠️ Uploads are capped at 4 MB on Lambda (request size limit).
- ⚠️ A volunteer signs in through the volunteer portal only; their personal member pages (own RSVPs, prayer requests) need a separate member account. Kept from the original design to avoid exposing staff permissions inside member pages.
- ⚠️ Lists are read with full-table scans – ideal for a church (hundreds to a few thousand people); revisit with DynamoDB indexes above ~20k people.
- ⚠️ iPhone push requires iOS 16.4+ and the app added to the Home Screen first (Apple restriction).
- ⚠️ Legal page text is a well-structured template for a church in India; the church should have it reviewed by its legal adviser.

## Test log (22 Nov 2026)
- Backend: **27/27 tests pass** (7 data-layer + 20 API), with deprecation warnings treated as errors
- Seed against local DynamoDB emulator: 51 people, 10 households, 14 groups, 8 events, 3 accounts
- Frontend: `tsc` 0 errors · ESLint 0 errors · production build succeeds (sw.js + manifest emitted)
- Playwright, real browser against the real backend:
  - 51 page visits across admin / volunteer / member at 390 px and 1366 px: 0 console errors, 0 failed API calls, 0 horizontal overflow
  - Admin created a member with a login in the People form → member signed in ✅
  - Admin assigned volunteer areas → volunteer signed in, saw only granted areas ✅ (found and fixed the write-without-read 404)
  - Member submitted a prayer request → visible in admin inbox ✅; member RSVP ✅
  - Push: device subscribed via FCM, test notification delivered, and an admin announcement was displayed by the member's service worker ✅
  - Chrome offered "Install app" (PWA installability criteria met) ✅
