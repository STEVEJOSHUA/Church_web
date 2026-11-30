import logging
from datetime import timedelta
from typing import Dict, Optional

from config.security import create_access_token, create_refresh_token, decode_token, verify_password
from config.settings import settings
from utils.authz import normalize_permissions, user_doc_is_admin, user_doc_is_volunteer
from utils.helpers import clean_id, get_current_timestamp

logger = logging.getLogger(__name__)


def _mask(identifier: str) -> str:
    text = str(identifier or "")
    return f"***{text[-3:]}" if len(text) > 3 else "***"


def _user_payload(user: Dict, person: Optional[Dict] = None) -> Dict:
    admin = user_doc_is_admin(user)
    permissions = [] if admin else normalize_permissions(user.get("permissions"))
    return {
        "user_id": str(user["_id"]),
        "mobile": user.get("mobile"),
        "admin": admin,
        "volunteer": not admin and (len(permissions) > 0 or user_doc_is_volunteer(user)),
        "permissions": permissions,
        "person_id": clean_id(user.get("personId")),
        "token_version": int(user.get("tokenVersion") or 0),
        "display_name": user.get("displayName") or f"{user.get('firstName', '')} {user.get('lastName', '')}".strip(),
        "person": person,
    }


async def authenticate_by_mobile_password(db, mobile: str, password: str) -> Optional[Dict]:
    identifier = str(mobile or "").strip()
    user = None
    if "@" in identifier:
        email_norm = identifier.lower()
        user = await db.users.find_one({"emailNormalized": email_norm, "isActive": True})
        if not user:
            person = await db.people.find_one({"emailNormalized": email_norm})
            if person:
                user = await db.users.find_one({"personId": person["_id"], "isActive": True})
    else:
        normalized_mobile = "".join(ch for ch in identifier if ch.isdigit())
        if normalized_mobile:
            user = await db.users.find_one({"mobileNormalized": normalized_mobile, "isActive": True})
    if not user or not verify_password(password or "", user.get("passwordHash") or ""):
        logger.warning("Authentication failed for %s", _mask(identifier))
        return None
    person = await db.people.find_one({"_id": user["personId"]}) if clean_id(user.get("personId")) else None
    return _user_payload(user, person)


async def create_tokens(user_data: Dict) -> Dict:
    claims = {
        "sub": user_data["user_id"],
        "admin": user_data["admin"],
        "volunteer": user_data.get("volunteer", False),
        "permissions": user_data.get("permissions", []),
        "tv": user_data.get("token_version", 0),
    }
    access_token = create_access_token(data=claims, expires_delta=timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES))
    refresh_token = create_refresh_token(data=claims)
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "admin": user_data["admin"],
        "volunteer": user_data.get("volunteer", False),
        "permissions": user_data.get("permissions", []),
        "user_id": user_data["user_id"],
        "person_id": user_data.get("person_id"),
        "display_name": user_data.get("display_name"),
    }


async def refresh_access_token(db, refresh_token: str) -> Optional[Dict]:
    payload = decode_token(refresh_token)
    if payload is None or payload.get("type") != "refresh":
        return None
    user_id = clean_id(payload.get("sub"))
    user = await db.users.find_one({"_id": user_id, "isActive": True}) if user_id else None
    if user is None or int(payload.get("tv", 0)) != int(user.get("tokenVersion") or 0):
        return None
    return await create_tokens(_user_payload(user))


async def update_last_login(db, user_id: str) -> None:
    await db.users.update_one({"_id": user_id}, {"$set": {"lastLogin": get_current_timestamp()}})
