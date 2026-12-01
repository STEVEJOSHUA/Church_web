import os
from typing import Any, Dict

from config.settings import settings


def client_kwargs() -> Dict[str, Any]:
    kwargs: Dict[str, Any] = {"region_name": settings.AWS_REGION}
    if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
        kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
        kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
        token = os.getenv("AWS_SESSION_TOKEN")
        if token:
            kwargs["aws_session_token"] = token
    return kwargs
