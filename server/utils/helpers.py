from bson import ObjectId
from typing import Any, Dict, Union, Iterable
from datetime import datetime, date, timezone
import re


def coerce_date_fields_to_datetime(data: Dict[str, Any], keys: Iterable[str]) -> None:
    for key in keys:
        if key not in data:
            continue
        value = data[key]
        if value is None:
            continue
        if isinstance(value, datetime):
            continue
        if isinstance(value, date):
            data[key] = datetime(value.year, value.month, value.day, 0, 0, 0)

def object_id_to_str(obj: Any) -> Any:
    if isinstance(obj, ObjectId):
        return str(obj)
    elif isinstance(obj, dict):
        return {k: object_id_to_str(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [object_id_to_str(item) for item in obj]
    return obj

def str_to_object_id(id_str: str) -> ObjectId:
    try:
        return ObjectId(id_str)
    except Exception:
        raise ValueError(f"Invalid ObjectId: {id_str}")

def safe_object_id_to_str(obj: Union[ObjectId, str, None]) -> Union[str, None]:
    if obj is None:
        return None
    if isinstance(obj, ObjectId):
        return str(obj)
    if isinstance(obj, str):
        return obj
    return str(obj)

def sanitize_regex_pattern(pattern: str) -> str:
    escaped = re.escape(pattern)
    return escaped

def prepare_response(data: Any, message: str = "Success") -> Dict:
    return {
        "success": True,
        "data": object_id_to_str(data),
        "message": message
    }

def prepare_error_response(error_code: str, message: str, details: Any = None) -> Dict:
    response = {
        "success": False,
        "error": {
            "code": error_code,
            "message": message
        }
    }
    if details:
        response["error"]["details"] = details
    return response

def get_current_timestamp() -> datetime:
    """UTC wall time as naive datetime — consistent instant for Mongo and APIs."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

def prepare_paginated_response(data: Any, total: int, skip: int, limit: int, message: str = "Success") -> Dict:
    return {
        "success": True,
        "data": object_id_to_str(data),
        "pagination": {
            "total": total,
            "skip": skip,
            "limit": limit,
            "hasMore": (skip + limit) < total
        },
        "message": message
    }

