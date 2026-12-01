# Church Management API (backend)

FastAPI service for the church portal. Data is stored in **Amazon DynamoDB**, uploads on disk or in S3, and members receive **Web Push** notifications.

> **Production runs on AWS Lambda + CloudFront.** See [`../infra/README.md`](../infra/README.md) for the one-command deployment. The EC2 instructions below remain as an alternative.

- REST API under `/api`, health check at `/health`
- One DynamoDB table per collection, named `<DYNAMODB_TABLE_PREFIX><collection>` (created automatically on first start)
- **Password-free sign-in:** a 6-digit one-time code is sent by SMS (Amazon SNS) or email (Amazon SES)
- JWT access + refresh tokens; other sessions are signed out automatically on deactivation or role change

## 1. Requirements

- Python 3.11+
- An AWS account with DynamoDB in your chosen region
- For push notifications: VAPID keys (generated below)

## 2. Configure

```bash
cd server
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env`:

| Variable | What to put |
|---|---|
| `ENVIRONMENT` | `production` on the server (secrets are mandatory) |
| `DEBUG` | `false` in production (hides API docs and error details) |
| `AWS_REGION` | Region of your DynamoDB tables, e.g. `ap-south-1` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Leave **empty on EC2** and attach an IAM role instead (recommended). Fill only when running outside AWS. |
| `DYNAMODB_TABLE_PREFIX` | e.g. `church_` – lets several environments share one account (`church_staging_`) |
| `DYNAMODB_ENDPOINT_URL` | Leave empty for AWS. Only for local emulators. |
| `DYNAMODB_AUTO_CREATE_TABLES` | `true` creates missing tables on start-up (needs `dynamodb:CreateTable`) |
| `JWT_SECRET_KEY` | Long random string: `python -c "import secrets;print(secrets.token_urlsafe(48))"` |
| `PUBLIC_BASE_URL` | Public URL of this API, e.g. `https://api.yourchurch.org` (used for image links) |
| `CORS_ORIGINS` | Frontend URL(s), comma separated, e.g. `https://app.yourchurch.org` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | From `python scripts/generate_vapid_keys.py` (generate once, keep forever) |
| `VAPID_SUBJECT` | `mailto:` address of the church office |
| `BOOTSTRAP_ADMIN_*` | First administrator account used by `create_admin.py` (mobile + email; no password) |
| `OTP_DELIVERY_MODE` | `aws` sends codes with SNS/SES. `console` only logs them, and works only when `ENVIRONMENT` is `development` or `test` |
| `SES_FROM_EMAIL` | Verified SES sender address for email codes |
| `OTP_SMS_ENABLED`, `SMS_SENDER_ID`, `SMS_ENTITY_ID`, `SMS_TEMPLATE_ID` | Text-message codes. India needs DLT registration: use your DLT header, Principal Entity ID and OTP template ID |
| `OTP_TTL_SECONDS` / `OTP_RESEND_SECONDS` / `OTP_MAX_SENDS_PER_HOUR` / `OTP_MAX_ATTEMPTS` | Code lifetime (300 s), resend wait (60 s), codes per hour (5), wrong tries per code (5) |
| `STORAGE_BACKEND` / `S3_BUCKET` | `local` (disk) or `s3` |

> Changing the VAPID keys later disconnects every device that enabled notifications; they will need to turn them on again.

## 3. First run

```bash
python scripts/generate_vapid_keys.py   # paste the two lines into .env
python create_admin.py                   # creates the first administrator
uvicorn main:app --host 127.0.0.1 --port 8050
```

Optional demo data (clears all tables first – never run against live data):

```bash
python seed_static.py
```

Demo accounts after seeding: admin = `BOOTSTRAP_ADMIN_MOBILE`, member `9000000001`, volunteer `9000000002`. With `OTP_DELIVERY_MODE=console` the code is printed in the API log and available at `GET /api/auth/dev/otp?identifier=...` (development only).

Emergency sign-in (no SMS/email needed), from a trusted computer with the live settings: `python scripts/issue_login_code.py <mobile-or-email>`.

## 4. IAM permissions (EC2 instance role)

Attach a role to the EC2 instance with this policy (replace region/account/prefix):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:DescribeTable", "dynamodb:CreateTable",
        "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:Scan"
      ],
      "Resource": "arn:aws:dynamodb:ap-south-1:123456789012:table/church_*"
    },
    { "Effect": "Allow", "Action": "dynamodb:ListTables", "Resource": "*" }
  ]
}
```

Once the tables exist you may remove `dynamodb:CreateTable` and set `DYNAMODB_AUTO_CREATE_TABLES=false`. Enable **Point-in-time recovery** on each table for backups.

## 5. Deploy on EC2 (Ubuntu)

```bash
sudo apt update && sudo apt install -y python3.11 python3.11-venv nginx certbot python3-certbot-nginx
sudo mkdir -p /opt/church && sudo chown $USER /opt/church
# copy the server folder to /opt/church/server, then:
cd /opt/church/server && python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env && nano .env
.venv/bin/python scripts/generate_vapid_keys.py
.venv/bin/python create_admin.py
```

`/etc/systemd/system/church-api.service`:

```ini
[Unit]
Description=Church API
After=network.target

[Service]
WorkingDirectory=/opt/church/server
ExecStart=/opt/church/server/.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8050 --proxy-headers --forwarded-allow-ips=127.0.0.1
Restart=always
User=ubuntu

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now church-api
```

Run a **single** uvicorn process: sign-in throttling is kept in memory.

`/etc/nginx/sites-available/church-api`:

```nginx
server {
    server_name api.yourchurch.org;
    client_max_body_size 12m;
    location / {
        proxy_pass http://127.0.0.1:8050;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/church-api /etc/nginx/sites-enabled/
sudo certbot --nginx -d api.yourchurch.org
```

HTTPS is required: browsers only allow app install and push notifications on secure sites.

Back up `uploads/` and `private_uploads/` (photos and baptism certificates) – they live on the instance disk.

## 6. Tests

```bash
pip install -r requirements-dev.txt
pytest
```

The suite runs against an in-memory DynamoDB (moto) and covers authentication, permissions, every module, uploads and notifications.

## 7. Local development without AWS

```bash
moto_server -p 5005                     # local DynamoDB emulator (from requirements-dev)
```

In `.env`: `ENVIRONMENT=development`, `DYNAMODB_ENDPOINT_URL=http://127.0.0.1:5005`, `AWS_ACCESS_KEY_ID=local`, `AWS_SECRET_ACCESS_KEY=local`, `OTP_DELIVERY_MODE=console`, `OTP_SMS_ENABLED=true`.

## Roles

| Role | Signs in at | Can do |
|---|---|---|
| Administrator | `/admin/login` | Everything, including user accounts and settings |
| Volunteer | `/volunteer/login` | Only the areas granted in **Volunteers** (Manage includes View) |
| Member | `/user/login` | Own profile, household, events/RSVP, groups, tasks, prayer requests |

## Notifications sent

| Trigger | Who receives it |
|---|---|
| New announcement | Everyone |
| New public event | Everyone (group events: that group + admins) |
| Task assigned | The person, or every member of the assigned group |
| New prayer/blessing request | Administrators |
| Reply to a request | The member who asked |
