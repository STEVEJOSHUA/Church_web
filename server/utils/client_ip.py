from fastapi import Request

from config.settings import settings


def get_client_ip(request: Request) -> str:
    if settings.TRUST_CLOUDFRONT_VIEWER_ADDRESS:
        viewer = request.headers.get("cloudfront-viewer-address", "").strip()
        if viewer:
            return viewer.rsplit(":", 1)[0].strip("[]") if ":" in viewer else viewer
    hops = settings.TRUSTED_PROXY_HOPS
    if hops > 0:
        parts = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        if len(parts) >= hops:
            return parts[-hops]
    return request.client.host if request.client else "unknown"
