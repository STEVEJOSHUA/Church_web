# AWS deployment

The whole portal runs on serverless AWS services in **Mumbai (`ap-south-1`)**, behind one HTTPS address.

## Current live setup (Amplify hosting)

New AWS accounts can't create CloudFront distributions until AWS Support verifies them, so the site currently runs in **`--hosting amplify`** mode:

```
Browser ──HTTPS──► Amplify Hosting (https://portal.graceag.org, https://main.d1ki3iautad075.amplifyapp.com)
                     ├─ /*          React app
                     ├─ /api/*      ─proxy─► API Gateway ► Lambda "church-api"
                     └─ /uploads/*  ─proxy─► API Gateway ► Lambda ► S3 "church-data-…"/uploads
```

DNS for graceag.org stays at Hostinger (the main site and email are untouched); `portal` is a CNAME to Amplify.

Redeploy (2–4 minutes):

```powershell
D:\Church\.tvenv\Scripts\python.exe infra/deploy.py --profile church --church-name "Grace AG Church" --ses-from <sender-email> --hosting amplify --domain graceag.org --subdomain portal
```

The CloudFront layout described below (`--hosting cloudfront`) can be switched to later; it is the same API and data.

```
Browser ──HTTPS──► CloudFront ─┬─ /*          ► S3 "church-web-…"     (React app)
                               ├─ /api/*      ► API Gateway ► Lambda "church-api" (FastAPI)
                               └─ /uploads/*  ► S3 "church-data-…"    (photos; certificates stay private)
Lambda ► DynamoDB "church_*" tables · SNS (SMS codes) · SES (email codes)
```

| Piece | Why |
|---|---|
| CloudFront | HTTPS, global caching, one origin for the app and the API (no CORS) |
| API Gateway HTTP API | Fronts the Lambda, throttles at 50 req/s (cost cap) |
| Lambda (Python 3.12, arm64) | The FastAPI backend through Mangum; costs nothing when idle |
| DynamoDB (on-demand, point-in-time recovery) | All data, unchanged from before |
| S3 data bucket (versioned) | `uploads/` is public through CloudFront; `private/` (baptism certificates) is only readable by the API |
| SSM Parameter Store `/church/*` | JWT secret, CloudFront origin secret, Web Push keys (created once, reused by every deploy) |

The API rejects any request that does not carry the secret `X-Origin-Verify` header that only CloudFront adds, so the raw API Gateway URL is unusable on its own.

## Deploy or redeploy

Requirements: AWS CLI profile `church` (`aws configure --profile church`), Python with `boto3` and `cryptography` (the repo's `.tvenv` has them), Node.js.

```powershell
python infra/deploy.py --profile church --church-name "Grace AG Church" --ses-from <sender-email>
```

The script builds the Lambda package for Linux arm64, creates or updates the CloudFormation stack `church-portal`, uploads the API code, builds the website, uploads it to S3 and refreshes CloudFront. First run: about 10–15 minutes. Later runs: 2–4 minutes.

Useful flags: `--skip-frontend`, `--skip-backend`, `--bootstrap-admin <mobile> --admin-email <email>` (create or restore an administrator).

## Sign-in codes (OTP)

The main sign-in is a 6-digit code. Codes expire after 5 minutes, allow 5 wrong tries, and can be resent once a minute (5 per hour).

**Email (Amazon SES)**
1. The sender address must be verified (click the link AWS emails to it).
2. New accounts are in the SES *sandbox*: they can only send to verified addresses. To email every member, request production access: SES console → **Account dashboard → Request production access** (use case: transactional sign-in codes for a church member portal, expected volume under 100/day).

**Text messages (Amazon SNS) – India**
1. Register the church on a DLT portal (Jio, Vi, Airtel or BSNL) and get: Principal Entity ID, a 6-letter Sender ID (header), and an approved OTP template, for example
   `{#var#} is your OTP to sign in to Grace AG Church. Valid for 5 minutes. Do not share it with anyone.`
2. In AWS: open a support case to raise the **SMS spending limit** (new accounts are capped at $1/month and cannot even verify sandbox numbers), and request **production access** for SMS.
3. Redeploy with SMS turned on. The message text must match the DLT template exactly (`OTP_SMS_TEMPLATE` in `server/config/settings.py` uses `{code}` and `{church}`):
   ```powershell
   python infra/deploy.py --profile church --church-name "Grace AG Church" --ses-from <sender-email> --sms-enabled true --sms-sender-id ABCDEF --sms-entity-id 1234567890123456789 --sms-template-id 1234567890123456789
   ```
Until SMS is on, codes go to the person's email on file. People without an email cannot sign in until SMS works.

## Passwords (second sign-in option)

Members, volunteers and admins can also sign in with their mobile number or email plus a password.

- Every new account gets a temporary password (4 letters + 4 digits). Admins see it on **Admin → Passwords** and give it to the person. Older accounts: press **Create passwords for N accounts** on that page.
- People change their password from the account menu (**Change password**), or on the member Profile page.
- Each password is kept twice: a scrypt hash used for sign-in, and a copy encrypted with the KMS key `alias/church-passwords` that admins can reveal. Every reveal, reset and creation is logged (table `church_password_views`) and listed on the same page.
- 5 wrong passwords lock the account for 15 minutes; an admin reset or a code sign-in still works.
- The KMS key is retained if the stack is deleted. Deleting it makes the stored passwords unreadable (sign-in by hash still works until passwords are reset). It costs about $1 a month.

## Emergency sign-in

If neither SMS nor email works, create a code directly in the database from a trusted computer:

```powershell
$env:AWS_PROFILE="church"; $env:AWS_REGION="ap-south-1"; $env:ENVIRONMENT="production"; $env:DYNAMODB_TABLE_PREFIX="church_"; $env:DYNAMODB_AUTO_CREATE_TABLES="false"
$env:JWT_SECRET_KEY = aws ssm get-parameter --name /church/jwt-secret --with-decryption --query Parameter.Value --output text --profile church
cd $env:TEMP; python D:\Church\server\scripts\issue_login_code.py <admin-mobile>
```

Type the printed code on the sign-in page within 5 minutes. (Run it outside the `server` folder so the local `.env` is not picked up.)

## Costs (approximate, church scale)

Lambda, API Gateway, CloudFront, DynamoDB and S3 stay within or near the AWS free tiers: expect **under ₹200/month** excluding SMS. SMS to India is billed per message; email is about ₹8 per 1,000. A **$6/month budget alert** emails the administrator at 80% of actual and 100% of forecast spend.

## Logs and troubleshooting

- API logs: CloudWatch → Log groups → `/aws/lambda/church-api` (kept 30 days)
- `aws cloudformation describe-stack-events --stack-name church-portal --profile church` shows deployment failures

## Removing everything

```powershell
aws cloudformation delete-stack --stack-name church-portal --profile church
```

DynamoDB tables and the data bucket are **retained** on purpose (member data). Delete them by hand only if you really mean to erase the data.
