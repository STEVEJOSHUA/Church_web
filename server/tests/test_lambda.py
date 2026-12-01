import asyncio

import boto3

from test_api import admin, client, person_payload

assert client and admin


def await_result(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def test_origin_secret_blocks_direct_calls(client, monkeypatch):
    from config.settings import settings

    monkeypatch.setattr(settings, "ORIGIN_VERIFY_SECRET", "s3cret-value")
    assert client.get("/api/health").status_code == 403
    assert client.get("/api/health", headers={"X-Origin-Verify": "wrong"}).status_code == 403
    assert client.get("/api/health", headers={"X-Origin-Verify": "s3cret-value"}).status_code == 200


def test_cloudfront_viewer_address_is_used_for_ip(monkeypatch):
    from starlette.requests import Request

    from config.settings import settings
    from utils.client_ip import get_client_ip

    def req(headers):
        return Request({"type": "http", "headers": [(k.encode(), v.encode()) for k, v in headers.items()], "client": ("10.0.0.1", 1)})

    assert get_client_ip(req({"cloudfront-viewer-address": "1.2.3.4:5555"})) == "10.0.0.1"
    monkeypatch.setattr(settings, "TRUST_CLOUDFRONT_VIEWER_ADDRESS", True)
    assert get_client_ip(req({"cloudfront-viewer-address": "1.2.3.4:5555"})) == "1.2.3.4"
    assert get_client_ip(req({"cloudfront-viewer-address": "2001:db8::1:443"})) == "2001:db8::1"
    assert get_client_ip(req({})) == "10.0.0.1"
    monkeypatch.setattr(settings, "TRUST_CLOUDFRONT_VIEWER_ADDRESS", False)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 2)
    assert get_client_ip(req({"x-forwarded-for": "6.6.6.6, 5.5.5.5, 130.176.1.1"})) == "5.5.5.5"
    assert get_client_ip(req({"x-forwarded-for": "5.5.5.5"})) == "10.0.0.1"


def test_lambda_session_token_is_passed_to_boto3(monkeypatch):
    from config.aws import client_kwargs

    monkeypatch.setenv("AWS_SESSION_TOKEN", "temporary-token")
    assert client_kwargs()["aws_session_token"] == "temporary-token"
    monkeypatch.delenv("AWS_SESSION_TOKEN")
    assert "aws_session_token" not in client_kwargs()


def test_s3_storage_public_and_private(client, admin, monkeypatch):
    from config.settings import settings
    from services import storage

    boto3.client("s3", region_name="us-east-1").create_bucket(Bucket="church-data-test")
    monkeypatch.setattr(settings, "STORAGE_BACKEND", "s3")
    monkeypatch.setattr(settings, "S3_BUCKET", "church-data-test")
    monkeypatch.setattr(settings, "PUBLIC_BASE_URL", "https://example.cloudfront.net")
    monkeypatch.setattr(storage, "_s3", None)
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    r = client.post("/api/uploads", data={"purpose": "person_avatar"}, files={"file": ("a.png", png, "image/png")}, headers=admin)
    url = r.json()["data"]["url"]
    assert url.startswith("https://example.cloudfront.net/uploads/") and url.endswith(".png")
    s3 = boto3.client("s3", region_name="us-east-1")
    from main import public_upload

    served = await_result(public_upload(url.rsplit("/", 1)[1]))
    assert served.status_code == 200 and served.body == png and served.media_type == "image/png"
    assert await_result(public_upload("missing.png")).status_code == 404
    assert await_result(public_upload("x.pdf")).status_code == 404
    assert s3.get_object(Bucket="church-data-test", Key="uploads/" + url.rsplit("/", 1)[1])["Body"].read() == png
    pdf = b"%PDF-1.4 certificate"
    ref = client.post("/api/uploads", data={"purpose": "baptism_certificate"}, files={"file": ("c.pdf", pdf, "application/pdf")}, headers=admin).json()["data"]["url"]
    assert ref.startswith("private://")
    keys = [o["Key"] for o in s3.list_objects_v2(Bucket="church-data-test")["Contents"]]
    assert "private/" + ref.split("://")[1] in keys
    p = client.post("/api/people", json=person_payload("Cert", "Holder", baptismCertificate=ref), headers=admin).json()["data"]
    dl = client.get(f"/api/people/{p['id']}/baptism-certificate", headers=admin)
    assert dl.status_code == 200 and dl.content == pdf and dl.headers["content-type"] == "application/pdf"


def test_lambda_handler_serves_requests(aws, db):
    import lambda_handler

    event = {
        "version": "2.0",
        "routeKey": "$default",
        "rawPath": "/api/health",
        "rawQueryString": "",
        "headers": {"host": "abc.lambda-url.ap-south-1.on.aws", "accept": "application/json"},
        "requestContext": {"http": {"method": "GET", "path": "/api/health", "sourceIp": "1.2.3.4", "protocol": "HTTP/1.1"}, "stage": "$default"},
        "isBase64Encoded": False,
    }

    class Ctx:
        function_name = "church-api"
        aws_request_id = "test"

    resp = lambda_handler.handler(event, Ctx())
    assert resp["statusCode"] == 200 and "healthy" in resp["body"]
