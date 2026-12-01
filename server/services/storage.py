import asyncio
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

import boto3
from botocore.exceptions import ClientError

from config.aws import client_kwargs
from config.settings import settings

PRIVATE_PREFIX = "private://"
PUBLIC_KEY_PREFIX = "uploads/"
PRIVATE_KEY_PREFIX = "private/"

_s3 = None


def _client():
    global _s3
    if _s3 is None:
        _s3 = boto3.client("s3", **client_kwargs())
    return _s3


def use_s3() -> bool:
    return settings.STORAGE_BACKEND == "s3"


def _safe_name(name: str) -> Optional[str]:
    if not name or "/" in name or "\\" in name or ".." in name:
        return None
    return name


async def save(name: str, data: bytes, content_type: str, private: bool) -> str:
    if use_s3():
        key = f"{PRIVATE_KEY_PREFIX if private else PUBLIC_KEY_PREFIX}{name}"
        extra = {"CacheControl": "private, no-store"} if private else {"CacheControl": "public, max-age=31536000, immutable"}
        await asyncio.to_thread(_client().put_object, Bucket=settings.S3_BUCKET, Key=key, Body=data, ContentType=content_type, **extra)
    else:
        root = Path(settings.PRIVATE_UPLOAD_DIR if private else settings.UPLOAD_DIR)
        root.mkdir(parents=True, exist_ok=True)
        (root / name).write_bytes(data)
    if private:
        return f"{PRIVATE_PREFIX}{name}"
    return f"{settings.PUBLIC_BASE_URL.rstrip('/')}/uploads/{name}"


def _locate(reference: Optional[str]) -> Optional[tuple]:
    if not reference:
        return None
    if reference.startswith(PRIVATE_PREFIX):
        name, private = reference[len(PRIVATE_PREFIX):], True
    else:
        name, private = Path(urlparse(reference).path or reference).name, False
    name = _safe_name(name)
    return (name, private) if name else None


async def read(reference: Optional[str]) -> Optional[bytes]:
    located = _locate(reference)
    if not located:
        return None
    name, private = located
    if use_s3():
        key = f"{PRIVATE_KEY_PREFIX if private else PUBLIC_KEY_PREFIX}{name}"
        try:
            obj = await asyncio.to_thread(_client().get_object, Bucket=settings.S3_BUCKET, Key=key)
        except ClientError:
            return None
        return await asyncio.to_thread(obj["Body"].read)
    path = Path(settings.PRIVATE_UPLOAD_DIR if private else settings.UPLOAD_DIR) / name
    return path.read_bytes() if path.is_file() else None


def suffix_of(reference: Optional[str]) -> str:
    located = _locate(reference)
    return Path(located[0]).suffix.lower() if located else ""
