"""Build and deploy the church portal to AWS.

Usage (from the repository root, with the AWS CLI profile configured):
    python infra/deploy.py --profile church --church-name "Grace AG Church" --ses-from you@example.com
    python infra/deploy.py ... --bootstrap-admin 9876543210 --admin-email you@example.com

Secrets (JWT key, CloudFront origin secret, VAPID keys) are generated once and kept in
SSM Parameter Store under /church/, so redeploys keep everyone signed in.
"""
import argparse
import base64
import io
import json
import mimetypes
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

import boto3
from botocore.exceptions import ClientError

ROOT = Path(__file__).resolve().parent.parent
SERVER = ROOT / "server"
CLIENT = ROOT / "client"
TEMPLATE = ROOT / "infra" / "church-stack.yaml"
STACK = "church-portal"
SERVER_PACKAGES = ("config", "routes", "schemas", "services", "utils")
SERVER_FILES = ("main.py", "lambda_handler.py")
SKIP_REQUIREMENTS = ("uvicorn", "boto3", "python-dotenv")


def log(msg):
    print(f"==> {msg}", flush=True)


def ssm_secret(ssm, name, factory, secure=True):
    try:
        return ssm.get_parameter(Name=name, WithDecryption=True)["Parameter"]["Value"]
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "ParameterNotFound":
            raise
    value = factory()
    ssm.put_parameter(Name=name, Value=value, Type="SecureString" if secure else "String")
    log(f"Created {name} in Parameter Store")
    return value


def vapid_pair():
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    def b64url(data):
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

    key = ec.generate_private_key(ec.SECP256R1())
    private_raw = key.private_numbers().private_value.to_bytes(32, "big")
    public_raw = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return b64url(public_raw), b64url(private_raw)


def build_lambda_zip() -> bytes:
    log("Building Lambda package (Linux arm64, Python 3.12)")
    reqs = [
        line.strip()
        for line in (SERVER / "requirements.txt").read_text().splitlines()
        if line.strip() and not line.startswith("#") and not line.strip().lower().startswith(SKIP_REQUIREMENTS)
    ]
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / "pkg"
        wheelhouse = Path(tmp) / "wheels"
        pip = [sys.executable, "-m", "pip", "--disable-pip-version-check"]
        subprocess.run([*pip, "wheel", "--quiet", "--wheel-dir", str(wheelhouse), *reqs], check=True)
        cmd = [
            *pip, "install", "--quiet", "--no-compile", "--find-links", str(wheelhouse),
            "--platform", "manylinux2014_aarch64", "--implementation", "cp", "--python-version", "3.12",
            "--only-binary=:all:", "--target", str(target), *reqs,
        ]
        subprocess.run(cmd, check=True)
        for pkg in SERVER_PACKAGES:
            shutil.copytree(SERVER / pkg, target / pkg, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        for name in SERVER_FILES:
            shutil.copy2(SERVER / name, target / name)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for path in sorted(target.rglob("*")):
                if path.is_file() and "__pycache__" not in path.parts:
                    info = zipfile.ZipInfo(str(path.relative_to(target)).replace("\\", "/"), date_time=(2020, 1, 1, 0, 0, 0))
                    info.external_attr = 0o644 << 16
                    info.compress_type = zipfile.ZIP_DEFLATED
                    zf.writestr(info, path.read_bytes())
    data = buf.getvalue()
    log(f"Lambda package: {len(data) / 1024 / 1024:.1f} MB")
    return data


def deploy_stack(cf, params):
    body = TEMPLATE.read_text(encoding="utf-8")
    parameters = [{"ParameterKey": k, "ParameterValue": str(v)} for k, v in params.items()]
    try:
        status = cf.describe_stacks(StackName=STACK)["Stacks"][0]["StackStatus"]
        exists = True
    except ClientError:
        status, exists = None, False
    if status == "ROLLBACK_COMPLETE":
        log("Removing the earlier failed stack record before trying again")
        cf.delete_stack(StackName=STACK)
        cf.get_waiter("stack_delete_complete").wait(StackName=STACK)
        exists = False
    try:
        if exists:
            log("Updating CloudFormation stack")
            cf.update_stack(StackName=STACK, TemplateBody=body, Parameters=parameters, Capabilities=["CAPABILITY_IAM"])
            waiter = cf.get_waiter("stack_update_complete")
        else:
            log("Creating CloudFormation stack (CloudFront takes 5-15 minutes the first time)")
            cf.create_stack(StackName=STACK, TemplateBody=body, Parameters=parameters, Capabilities=["CAPABILITY_IAM"], OnFailure="ROLLBACK")
            waiter = cf.get_waiter("stack_create_complete")
        waiter.wait(StackName=STACK, WaiterConfig={"Delay": 15, "MaxAttempts": 160})
    except ClientError as exc:
        if "No updates are to be performed" not in str(exc):
            raise
        log("Stack already up to date")
    except Exception:
        events = cf.describe_stack_events(StackName=STACK)["StackEvents"][:15]
        for ev in events:
            if "FAILED" in ev["ResourceStatus"]:
                print(f"  {ev['LogicalResourceId']}: {ev.get('ResourceStatusReason')}")
        raise
    outputs = cf.describe_stacks(StackName=STACK)["Stacks"][0].get("Outputs", [])
    return {o["OutputKey"]: o["OutputValue"] for o in outputs}


def deploy_lambda(lam, name, zip_bytes):
    log("Uploading API code to Lambda")
    lam.update_function_code(FunctionName=name, ZipFile=zip_bytes)
    lam.get_waiter("function_updated_v2").wait(FunctionName=name)


def build_frontend(church_name):
    log("Building website")
    env = {**os.environ, "VITE_API_BASE_URL": "/api", "VITE_APP_NAME": church_name}
    npm = "npm.cmd" if os.name == "nt" else "npm"
    subprocess.run([npm, "run", "build"], cwd=CLIENT, env=env, check=True)
    return CLIENT / "dist"


def cache_control(key):
    if key.startswith("assets/"):
        return "public, max-age=31536000, immutable"
    if key.endswith((".html", ".webmanifest", ".json")) or key in ("sw.js", "registerSW.js"):
        return "no-cache"
    return "public, max-age=3600"


def upload_site(s3, bucket, dist):
    log("Uploading website to S3")
    files = sorted(p for p in dist.rglob("*") if p.is_file())
    for path in sorted(files, key=lambda p: p.name == "index.html"):
        key = str(path.relative_to(dist)).replace("\\", "/")
        ctype = mimetypes.guess_type(key)[0] or "application/octet-stream"
        if key.endswith(".webmanifest"):
            ctype = "application/manifest+json"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json", "application/manifest+json", "image/svg+xml"):
            ctype += "; charset=utf-8"
        s3.put_object(Bucket=bucket, Key=key, Body=path.read_bytes(), ContentType=ctype, CacheControl=cache_control(key))
    log(f"Uploaded {len(files)} files")


def deploy_amplify(amp, app_id, dist):
    log("Publishing website on Amplify Hosting")
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(p for p in dist.rglob("*") if p.is_file()):
            zf.write(path, str(path.relative_to(dist)).replace("\\", "/"))
    job = amp.create_deployment(appId=app_id, branchName="main")
    import urllib.request

    req = urllib.request.Request(job["zipUploadUrl"], data=buf.getvalue(), method="PUT", headers={"Content-Type": "application/zip"})
    urllib.request.urlopen(req).read()
    amp.start_deployment(appId=app_id, branchName="main", jobId=job["jobId"])
    for _ in range(120):
        status = amp.get_job(appId=app_id, branchName="main", jobId=job["jobId"])["job"]["summary"]["status"]
        if status in ("SUCCEED", "FAILED", "CANCELLED"):
            break
        time.sleep(5)
    if status != "SUCCEED":
        raise SystemExit(f"Amplify deployment {status}")
    log("Website published")


def connect_domain(amp, app_id, domain, prefix):
    try:
        info = amp.get_domain_association(appId=app_id, domainName=domain)["domainAssociation"]
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "NotFoundException":
            raise
        log(f"Connecting {prefix}.{domain}")
        info = amp.create_domain_association(
            appId=app_id, domainName=domain, enableAutoSubDomain=False,
            subDomainSettings=[{"prefix": prefix, "branchName": "main"}],
        )["domainAssociation"]
    for _ in range(24):
        if info.get("certificateVerificationDNSRecord") and all(s.get("dnsRecord") for s in info.get("subDomains", [])):
            break
        time.sleep(5)
        info = amp.get_domain_association(appId=app_id, domainName=domain)["domainAssociation"]
    log(f"Domain status: {info.get('domainStatus')}")
    print("\n  Add these DNS records at your DNS provider (Hostinger):")
    if info.get("certificateVerificationDNSRecord"):
        print(f"    {info['certificateVerificationDNSRecord']}")
    for sub in info.get("subDomains", []):
        print(f"    {sub.get('dnsRecord')}  (verified: {sub.get('verified')})")
    print()


def invalidate(cfront, dist_id):
    log("Refreshing CloudFront cache")
    cfront.create_invalidation(
        DistributionId=dist_id,
        InvalidationBatch={"Paths": {"Quantity": 1, "Items": ["/*"]}, "CallerReference": str(time.time())},
    )


def _password_key(profile, region):
    fn = boto3.Session(profile_name=profile, region_name=region).client("lambda").get_function_configuration(FunctionName="church-api")
    return fn.get("Environment", {}).get("Variables", {}).get("PASSWORD_KMS_KEY_ID", "")


def bootstrap(profile, region, jwt_secret, mobile, email, church_name, first, last):
    log(f"Creating administrator {mobile} and church name")
    code = f"""
import asyncio, sys
sys.path.insert(0, {str(SERVER)!r})
from config.database import get_database
from create_admin import bootstrap
from schemas.settings import SettingsUpdate
from services.settings_service import update_settings
asyncio.run(bootstrap({mobile!r}, {first!r}, {last!r}, {email!r}))
asyncio.run(update_settings(get_database(), SettingsUpdate(churchName={church_name!r})))
print("Church name saved")
"""
    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith(("AWS_ACCESS", "AWS_SECRET", "AWS_SESSION", "DYNAMODB_"))},
        "AWS_PROFILE": profile,
        "AWS_REGION": region,
        "AWS_DEFAULT_REGION": region,
        "ENVIRONMENT": "production",
        "JWT_SECRET_KEY": jwt_secret,
        "DYNAMODB_TABLE_PREFIX": "church_",
        "DYNAMODB_AUTO_CREATE_TABLES": "false",
        "PASSWORD_KMS_KEY_ID": _password_key(profile, region),
    }
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, "-c", code], cwd=tmp, env=env, check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--profile", default="church")
    ap.add_argument("--region", default="ap-south-1")
    ap.add_argument("--church-name", required=True)
    ap.add_argument("--ses-from", default="")
    ap.add_argument("--sms-enabled", choices=["true", "false"], default="false")
    ap.add_argument("--sms-sender-id", default="")
    ap.add_argument("--sms-entity-id", default="")
    ap.add_argument("--sms-template-id", default="")
    ap.add_argument("--trusted-proxy-hops", type=int, default=0)
    ap.add_argument("--vapid-subject", default="")
    ap.add_argument("--bootstrap-admin", metavar="MOBILE")
    ap.add_argument("--admin-email")
    ap.add_argument("--admin-first-name", default="Church")
    ap.add_argument("--admin-last-name", default="Admin")
    ap.add_argument("--hosting", choices=["amplify", "cloudfront"], default="amplify")
    ap.add_argument("--domain", help="Custom domain for the website, e.g. graceag.org (Amplify hosting)")
    ap.add_argument("--subdomain", default="portal")
    ap.add_argument("--skip-frontend", action="store_true")
    ap.add_argument("--skip-backend", action="store_true")
    args = ap.parse_args()

    session = boto3.Session(profile_name=args.profile, region_name=args.region)
    ssm = session.client("ssm")
    jwt_secret = ssm_secret(ssm, "/church/jwt-secret", lambda: secrets.token_urlsafe(48))
    origin_secret = ssm_secret(ssm, "/church/origin-secret", lambda: secrets.token_urlsafe(32))
    vapid_json = ssm_secret(ssm, "/church/vapid-keys", lambda: json.dumps(dict(zip(("public", "private"), vapid_pair()))))
    vapid = json.loads(vapid_json)

    params = {
        "HostingMode": args.hosting,
        "ChurchName": args.church_name,
        "JwtSecret": jwt_secret,
        "OriginSecret": origin_secret,
        "VapidPublicKey": vapid["public"],
        "VapidPrivateKey": vapid["private"],
        "VapidSubject": args.vapid_subject or f"mailto:{args.ses_from or 'admin@example.com'}",
        "SesFromEmail": args.ses_from,
        "OtpSmsEnabled": args.sms_enabled,
        "SmsSenderId": args.sms_sender_id,
        "SmsEntityId": args.sms_entity_id,
        "SmsTemplateId": args.sms_template_id,
        "TrustedProxyHops": args.trusted_proxy_hops,
    }
    zip_bytes = None if args.skip_backend else build_lambda_zip()
    outputs = deploy_stack(session.client("cloudformation"), params)
    if zip_bytes:
        deploy_lambda(session.client("lambda"), outputs["FunctionName"], zip_bytes)
    if not args.skip_frontend:
        dist = build_frontend(args.church_name)
        if args.hosting == "cloudfront":
            upload_site(session.client("s3"), outputs["WebBucketName"], dist)
            invalidate(session.client("cloudfront"), outputs["DistributionId"])
        else:
            deploy_amplify(session.client("amplify"), outputs["AmplifyAppId"], dist)
    if args.hosting == "amplify" and args.domain:
        connect_domain(session.client("amplify"), outputs["AmplifyAppId"], args.domain, args.subdomain)
    if args.bootstrap_admin:
        bootstrap(args.profile, args.region, jwt_secret, args.bootstrap_admin, args.admin_email, args.church_name, args.admin_first_name, args.admin_last_name)
    log(f"Done. Site: {outputs['SiteUrl']}")


if __name__ == "__main__":
    main()
