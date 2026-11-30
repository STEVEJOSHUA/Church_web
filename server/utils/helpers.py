import re
from datetime import date, datetime, timezone
from typing import Any, Dict, Iterable, Optional

SENSITIVE_KEYS = frozenset({"passwordHash", "_v"})


def coerce_date_fields_to_datetime(data: Dict[str, Any], keys: Iterable[str]) -> None:
    for key in keys:
        value = data.get(key)
        if value is None or isinstance(value, datetime):
            continue
        if isinstance(value, date):
            data[key] = datetime(value.year, value.month, value.day)


def clean_id(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text or text.lower() in ("none", "null", "undefined"):
        return None
    return text


def escape_regex(pattern: str) -> str:
    return re.escape(pattern)


def to_public(obj: Any) -> Any:
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in SENSITIVE_KEYS or k == "_id":
                continue
            out[k] = to_public(v)
        if "_id" in obj and "id" not in out:
            out["id"] = str(obj["_id"])
        return out
    if isinstance(obj, (list, tuple)):
        return [to_public(item) for item in obj]
    return obj


def prepare_response(data: Any, message: str = "Success") -> Dict:
    return {"success": True, "data": to_public(data), "message": message}


def get_current_timestamp() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def prepare_paginated_response(data: Any, total: int, skip: int, limit: int, message: str = "Success") -> Dict:
    return {
        "success": True,
        "data": to_public(data),
        "pagination": {"total": total, "skip": skip, "limit": limit, "hasMore": (skip + limit) < total},
        "message": message,
    }
