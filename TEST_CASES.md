# Test Cases

Three automated layers plus this catalogue for manual acceptance testing.

| Layer | Command | Count | Last result (22 Nov 2026) |
|---|---|---|---|
| Backend API + data layer | `cd server && pytest` | 48 | ✅ 48 passed |
| Frontend unit | `cd client && npm test` | 11 | ✅ 11 passed |
| End-to-end browser | `cd client && npm run test:e2e` | 37 | ✅ 37 passed |

**Running end-to-end tests:** start the API and the frontend, load demo data (`python seed_static.py` – test environments only) and run the API with `ENVIRONMENT=development OTP_DELIVERY_MODE=console OTP_SMS_ENABLED=true` so the tests can read sign-in codes from `/api/auth/dev/otp` (set `E2E_BASE_URL` / `E2E_API_URL` if not `http://127.0.0.1:8040` / `http://127.0.0.1:8050/api`). Tests use the installed Google Chrome; set `E2E_BROWSER_CHANNEL=` (empty) to use Playwright's bundled Chromium after `npx playwright install chromium`. The HTML report is written to `client/e2e-report/`.

Legend for **Automated by**: `B:` backend test name in `server/tests`, `U:` unit test in `client/src/test`, `E:` end-to-end case ID in `client/e2e`.

## 1. Fresh installation

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| INS-01 | Start the API against an empty AWS account | 12 tables created automatically, all empty | B: `conftest` (tables created per test) |
| INS-02 | Run `python create_admin.py` | Exactly one record exists: the administrator | Manual (verified: users=1, all other tables=0) |
| INS-03 | Open the site | Landing page, no sample data anywhere; pages show friendly empty states | Manual (verified on every admin page) |
| INS-04 | Admin signs in, opens Settings, enters church name and service times | Name appears on landing, sign-in screens, legal pages and browser tab | B: `test_settings_and_public_settings` |

## 2. Sign-in and security

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| AUTH-01 | Enter a wrong one-time code | "Incorrect code. N attempts left"; still on sign-in page; no password field exists | E: TC-PUB-06, B: `test_otp_wrong_code_lockout_and_single_use` |
| AUTH-02 | 5 wrong codes; resend within 60 s; more than 5 codes an hour | Code cancelled; "Please wait N seconds"; "Too many codes requested" | B: `test_otp_wrong_code_lockout_and_single_use`, `test_otp_resend_cooldown_and_hourly_cap` |
| AUTH-09 | Request a code for an unknown number | Same response as a real account (no membership leak) | B: `test_otp_unknown_account_is_indistinguishable` |
| AUTH-10 | Code older than 5 minutes, or reused | Refused | B: `test_otp_expired_code_rejected`, `test_otp_wrong_code_lockout_and_single_use` |
| AUTH-11 | SMS fails or "send to my email instead" | Code goes to the email on file | B: `test_otp_email_channel_and_sms_fallback` |
| AUTH-12 | Invalid mobile/email typed | Caught before any code is sent | E: TC-PUB-09 |
| AUTH-03 | Use the wrong portal (e.g. member on admin sign-in) | Message pointing to the correct sign-in | B: `test_login_by_email_and_wrong_portal_messages` |
| AUTH-04 | Sign in with email instead of mobile | Works | B: `test_login_by_email_and_wrong_portal_messages` |
| AUTH-05 | Admin deactivates a signed-in user | That user is signed out on their next action | B: `test_deactivation_revokes_tokens` |
| AUTH-06 | Admin changes a user's role | Their existing sessions end | B: `test_refresh_token_revoked_after_role_change` |
| AUTH-07 | Member opens any `/admin` page or admin API | Redirected / refused (403) | E: TC-MEM-04, B: `test_member_is_refused_on_every_admin_endpoint` |
| AUTH-08 | Admin tries to remove their own access or the last admin | Refused with a clear message | B: `test_admin_safety_rails`, `test_last_admin_cannot_be_removed_by_another_admin` |

## 3. People, logins and households

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| PPL-01 | Create a person with "Allow sign-in" ticked | Person and login created together; member signs in with a code | E: TC-ADM-02, B: `test_member_access_is_scoped` |
| PPL-02 | Create a child with no email or phone | Saved | U: form validation, B: `test_person_crud_search_and_duplicates` |
| PPL-03 | Create two people with the same email | Second one refused | B: `test_person_crud_search_and_duplicates` |
| PPL-04 | Search by full name or part of a phone number | Correct person found | B: `test_person_crud_search_and_duplicates`, `test_global_search` |
| PPL-05 | Filter people by gender / area / no household; page through results | Correct totals and pages | B: `test_people_filters_and_pagination` |
| PPL-06 | Delete a person who has a login | Login disabled, removed from households, groups and RSVPs | B: `test_deleting_person_disables_their_login` |
| PPL-07 | Delete a head of household who has family members | Refused until the head is changed | B: `test_households_sync_and_cleanup` |
| HH-01 | Add a household from the Households page | Dialog opens; members become head / spouse / child | E: TC-ADM-05, B: `test_households_sync_and_cleanup` |
| HH-02 | Remove a child from a household | Child keeps a link to the family of origin (family tree) | B: `test_household_update_family_tree_and_member_view` |
| HH-03 | Record a marriage | New household, both spouses married, wedding date saved | B: `test_marriage_creates_household` |
| HH-04 | Member views another family's household | Refused | B: `test_household_update_family_tree_and_member_view` |

## 4. Volunteers

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| VOL-01 | Assign a volunteer "Attendance: Record" | Shown in plain language; volunteer lands on Attendance | E: TC-ADM-07, TC-VOL-01 |
| VOL-02 | Volunteer with only "Manage" permission opens the area | Allowed (Manage includes View) | U: permissions, B: `test_write_permission_implies_read` |
| VOL-03 | Volunteer opens an area not granted | Not available (404 / 403) | E: TC-VOL-01, B: `test_volunteer_permissions` |

## 5. Groups, events and attendance

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| GRP-01 | Add / remove group members from either the group or the person | Both stay in sync | B: `test_group_membership_single_source_and_private_events`, `test_group_update_and_member_visibility` |
| EVT-01 | Create an event | Appears in lists; everyone notified | E: TC-ADM-03, B: `test_rsvp_counts_and_status` |
| EVT-02 | Private (group) event | Visible and RSVP-able only for that group | B: `test_group_membership_single_source_and_private_events` |
| EVT-03 | RSVP twice, cancel twice, full capacity | Count never doubles or goes negative; full events refuse RSVP | E: TC-MEM-03, B: `test_rsvp_counts_and_status` |
| EVT-04 | Event dates in the past / today | Status becomes completed / happening now automatically | B: `test_rsvp_counts_and_status` |
| EVT-05 | Cancel and delete an event | Cancelled status kept; deleting removes its attendance | B: `test_event_update_cancel_and_delete_cascade` |
| ATT-01 | Check the same person in twice | Recorded once, message says "already checked in" | B: `test_attendance_deduplicates` |

## 6. Communication

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| ANN-01 | Publish an urgent announcement | Shown first; all devices notified | E: TC-ADM-04, B: `test_announcements_blessings_and_dashboards` |
| ANN-02 | Announcement with a past expiry date | Hidden unless "include expired" | B: `test_announcement_update_delete_and_expiry` |
| BLS-01 | Member submits a prayer request | Visible to the member and admins only; admins notified | E: TC-MEM-02, B: `test_blessing_status_and_privacy` |
| BLS-02 | Admin replies | Member notified; reply shows the admin's name | B: `test_announcements_blessings_and_dashboards` |
| TSK-01 | Member updates their task | Can change status only | B: `test_tasks_member_can_only_change_status` |
| TSK-02 | Task assigned to a group | Every group member sees it | B: `test_tasks_member_can_only_change_status` |
| DSH-01 | Dashboard | Correct counts, pending tasks, birthdays, weddings, newest members | B: `test_status_all_means_no_filter`, Manual |

## 7. Files and privacy

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| FIL-01 | Upload a baptism certificate | Stored privately; downloadable only through the signed-in API | B: `test_private_certificate_upload` |
| FIL-02 | Upload a fake image or an oversized file | Refused (400 / 413) | B: `test_private_certificate_upload`, `test_image_upload_and_member_profile_photo` |
| PRV-01 | Open Privacy, Terms, Data Protection, Cookies, Accessibility, Developed by | Pages render with the church's contact details | E: TC-PUB-03, U: footer |

## 8. App install and notifications

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| PWA-01 | Open the site in Chrome on Android / desktop | "Install app" offered | E: TC-PUB-07 (manifest + service worker); Manual on device |
| PWA-02 | iPhone Safari → Install app | Add-to-Home-Screen instructions shown | Manual |
| PSH-01 | Turn on notifications, send a test | Notification appears | B: `test_notification_endpoints_admin_broadcast`; Manual (verified real delivery via FCM) |
| PSH-02 | Admin posts an announcement | Member devices show it; tapping opens Announcements | B: `test_push_notifications_flow`; Manual (verified) |
| PSH-03 | Sign out | That device stops receiving notifications | Manual |

## 9. Look and feel

| ID | Steps | Expected | Automated by |
|---|---|---|---|
| UI-01 | Open on a dark-mode computer | Light theme by default; moon button switches to dark | E: TC-PUB-02 |
| UI-02 | Every page at 320 px – 3840 px (phones, tablets, laptops, 4K) | No sideways scrolling; content centred on very wide screens | E: TC-RES-01, TC-RES-02, TC-MEM-01 |
| UI-03 | Keyboard only / screen reader | All form fields announced by their labels | E: uses label-based selectors throughout |
