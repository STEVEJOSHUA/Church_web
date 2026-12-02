import base64
import hashlib
import hmac
import secrets
import time
from typing import Dict, List, Optional

from config.settings import settings
from services import password_vault
from services.otp_service import OtpError, _check_ip, _recent, find_user
from utils.helpers import clean_id, get_current_timestamp

SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**14, 8, 1
TEMP_LETTERS = "abcdefghjkmnpqrstuvwxyz"
TEMP_DIGITS = "23456789"
WRONG_PASSWORD = "Incorrect mobile number, email or password."
_DUMMY_HASH: Optional[str] = None


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=32)
    return "scrypt${}${}${}${}${}".format(
        SCRYPT_N, SCRYPT_R, SCRYPT_P, base64.b64encode(salt).decode(), base64.b64encode(digest).decode()
    )


def check_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        actual = hashlib.scrypt(
            password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=len(base64.b64decode(digest))
        )
        return hmac.compare_digest(actual, base64.b64decode(digest))
    except (ValueError, TypeError):
        return False


def _burn_time(password: str) -> None:
    """Spend the same time as a real check so unknown accounts can't be told apart by timing."""
    global _DUMMY_HASH
    if _DUMMY_HASH is None:
        _DUMMY_HASH = hash_password(secrets.token_hex(8))
    check_password(password, _DUMMY_HASH)


def new_temporary_password() -> str:
    letters = "".join(secrets.choice(TEMP_LETTERS) for _ in range(4))
    digits = "".join(secrets.choice(TEMP_DIGITS) for _ in range(4))
    return letters + digits


def validate_new_password(password: str) -> None:
    if len(password or "") < settings.PASSWORD_MIN_LENGTH:
        raise ValueError(f"Password must be at least {settings.PASSWORD_MIN_LENGTH} characters")
    if len(password) > 128:
        raise ValueError("Password must be at most 128 characters")
    if password != password.strip():
        raise ValueError("Password cannot start or end with a space")


async def set_password(db, user_id: str, password: str, temporary: bool) -> None:
    uid = clean_id(user_id)
    encrypted = await password_vault.encrypt(uid, password)
    await db.users.update_one(
        {"_id": uid},
        {
            "$set": {
                "passwordHash": hash_password(password),
                "passwordEnc": encrypted,
                "passwordTemporary": bool(temporary),
                "passwordUpdatedAt": get_current_timestamp(),
            }
        },
    )
    await db.auth_codes.update_one({"_id": f"pw:{uid}"}, {"$set": {"fails": [], "lockedUntil": 0, "ttl": int(time.time()) + 3600}}, upsert=True)


async def assign_temporary_password(db, user_id: str) -> str:
    password = new_temporary_password()
    await set_password(db, user_id, password, temporary=True)
    return password


async def login(db, identifier: str, password: str, ip: str) -> Dict:
    now = time.time()
    await _check_ip(db, ip, now)
    user = await find_user(db, identifier)
    if not user or not user.get("isActive", True) or not user.get("passwordHash"):
        _burn_time(password or "")
        raise OtpError(401, WRONG_PASSWORD)
    key = f"pw:{user['_id']}"
    doc = await db.auth_codes.find_one({"_id": key}) or {}
    locked_until = float(doc.get("lockedUntil") or 0)
    if locked_until > now:
        wait = int(locked_until - now) + 1
        minutes = max(1, round(wait / 60))
        raise OtpError(429, f"Too many wrong passwords. Try again in {minutes} minute{'s' if minutes != 1 else ''}, or sign in with a code.", wait)
    if not check_password(password or "", user["passwordHash"]):
        fails = _recent(doc.get("fails"), now) + [now]
        if len(fails) >= settings.PASSWORD_MAX_FAILURES:
            until = now + settings.PASSWORD_LOCK_SECONDS
            await db.auth_codes.update_one({"_id": key}, {"$set": {"fails": [], "lockedUntil": until, "ttl": int(until) + 3600}}, upsert=True)
            minutes = round(settings.PASSWORD_LOCK_SECONDS / 60)
            raise OtpError(429, f"Too many wrong passwords. Try again in {minutes} minutes, or sign in with a code.", settings.PASSWORD_LOCK_SECONDS)
        await db.auth_codes.update_one({"_id": key}, {"$set": {"fails": fails, "ttl": int(now) + 3600}}, upsert=True)
        raise OtpError(401, WRONG_PASSWORD)
    if doc.get("fails") or doc.get("lockedUntil"):
        await db.auth_codes.update_one({"_id": key}, {"$set": {"fails": [], "lockedUntil": 0}})
    return user


def _name(user: Dict) -> str:
    return user.get("displayName") or f"{user.get('firstName', '')} {user.get('lastName', '')}".strip() or "User"


async def log_access(db, viewer: Dict, target: Dict, action: str) -> None:
    await db.password_views.insert_one(
        {
            "viewerId": str(viewer["_id"]),
            "viewerName": _name(viewer),
            "targetUserId": str(target["_id"]),
            "targetName": _name(target),
            "action": action,
            "at": get_current_timestamp(),
        }
    )


async def reveal(db, viewer: Dict, user_id: str) -> Optional[Dict]:
    uid = clean_id(user_id)
    target = await db.users.find_one({"_id": uid}) if uid else None
    if not target:
        return None
    if not target.get("passwordEnc"):
        return {"userId": uid, "password": None, "temporary": False}
    password = await password_vault.decrypt(uid, target["passwordEnc"])
    await log_access(db, viewer, target, "view")
    return {"userId": uid, "password": password, "temporary": bool(target.get("passwordTemporary"))}


async def reset(db, viewer: Dict, user_id: str) -> Optional[Dict]:
    uid = clean_id(user_id)
    target = await db.users.find_one({"_id": uid}) if uid else None
    if not target:
        return None
    password = await assign_temporary_password(db, uid)
    await log_access(db, viewer, target, "reset")
    return {"userId": uid, "password": password, "temporary": True}


async def generate_missing(db, viewer: Dict) -> int:
    users = await db.users.find({}).to_list(length=None)
    count = 0
    for user in users:
        if not user.get("passwordHash"):
            await assign_temporary_password(db, user["_id"])
            await log_access(db, viewer, user, "generate")
            count += 1
    return count


async def recent_access(db, limit: int = 100) -> List[Dict]:
    rows = await db.password_views.find({}).to_list(length=None)
    rows.sort(key=lambda r: str(r.get("at") or ""), reverse=True)
    out = []
    for row in rows[:limit]:
        item = dict(row)
        item["id"] = str(item.pop("_id"))
        item.pop("_v", None)
        out.append(item)
    return out
