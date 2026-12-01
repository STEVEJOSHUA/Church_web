import hashlib
import hmac
import logging
import secrets
import time
from typing import Dict, List, Optional

from config.settings import settings
from services.otp_delivery import DeliveryError, send_email, send_sms, to_e164
from utils.helpers import clean_id

logger = logging.getLogger(__name__)

HOUR = 3600
GENERIC_SENT_MESSAGE = "If this account is registered, a sign-in code is on its way."
EMAIL_ONLY_MESSAGE = "If this account is registered, we've emailed a sign-in code to the email address on the account (check Spam too)."


def sent_message() -> Dict:
    sms = bool(settings.OTP_SMS_ENABLED)
    return {"message": GENERIC_SENT_MESSAGE if sms else EMAIL_ONLY_MESSAGE, "smsEnabled": sms}


class OtpError(Exception):
    def __init__(self, status_code: int, detail: str, retry_after: Optional[int] = None):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.retry_after = retry_after


def _now() -> float:
    return time.time()


def user_key(user_id: str) -> str:
    return f"u:{user_id}"


def _hash(user_id: str, code: str) -> str:
    return hmac.new(str(settings.JWT_SECRET_KEY).encode(), f"{user_id}:{code}".encode(), hashlib.sha256).hexdigest()


def new_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _recent(stamps: Optional[List], now: float) -> List[float]:
    return [float(t) for t in (stamps or []) if now - float(t) < HOUR]


async def find_user(db, identifier: str) -> Optional[Dict]:
    text = str(identifier or "").strip()
    if not text:
        return None
    if "@" in text:
        email = text.lower()
        user = await db.users.find_one({"emailNormalized": email})
        if not user:
            person = await db.people.find_one({"emailNormalized": email})
            if person:
                user = await db.users.find_one({"personId": person["_id"]})
        return user
    digits = "".join(ch for ch in text if ch.isdigit())
    if len(digits) < 10:
        return None
    candidates = [digits]
    if len(digits) == 12 and digits.startswith("91"):
        candidates.append(digits[2:])
    if len(digits) == 10:
        candidates.append(f"91{digits}")
    return await db.users.find_one({"mobileNormalized": {"$in": candidates}})


async def _email_for(db, user: Dict) -> Optional[str]:
    if user.get("emailNormalized"):
        return user["emailNormalized"]
    pid = clean_id(user.get("personId"))
    if pid:
        person = await db.people.find_one({"_id": pid})
        email = (person or {}).get("email") or (person or {}).get("emailNormalized")
        if email:
            return str(email).strip().lower()
    return None


async def _check_ip(db, ip: str, now: float) -> None:
    key = f"ip:{ip or 'unknown'}"
    doc = await db.auth_codes.find_one({"_id": key})
    hits = _recent((doc or {}).get("hits"), now)
    if len(hits) >= settings.OTP_MAX_REQUESTS_PER_IP_PER_HOUR:
        raise OtpError(429, "Too many sign-in attempts from this network. Please try again later.", HOUR)
    hits.append(now)
    await db.auth_codes.update_one({"_id": key}, {"$set": {"hits": hits, "ttl": int(now) + HOUR}}, upsert=True)


async def _deliver(db, user: Dict, uid: str, code: str, identifier: str, channel: Optional[str]) -> str:
    phone = to_e164(user.get("mobileNormalized") or user.get("mobile") or "")
    email = await _email_for(db, user) if settings.OTP_EMAIL_ENABLED else None
    sms_ok = settings.OTP_SMS_ENABLED and bool(phone)
    order: List[str] = []
    if channel == "email" or "@" in identifier:
        order = ["email", "sms"]
    else:
        order = ["sms", "email"]
    order = [c for c in order if (c == "sms" and sms_ok) or (c == "email" and email)]
    if not order:
        logger.warning("No delivery channel available for user %s", uid)
        return "none"
    last_error: Optional[Exception] = None
    for c in order:
        try:
            if c == "sms":
                await send_sms(user_key(uid), phone, code)
            else:
                await send_email(user_key(uid), email, code)
            return c
        except DeliveryError as exc:
            last_error = exc
    raise OtpError(503, "We couldn't send a code right now. Please try again in a few minutes.") from last_error


async def request_code(db, identifier: str, channel: Optional[str], ip: str) -> Dict:
    now = _now()
    await _check_ip(db, ip, now)
    user = await find_user(db, identifier)
    if not user or not user.get("isActive", True):
        return sent_message()
    uid = str(user["_id"])
    key = user_key(uid)
    existing = await db.auth_codes.find_one({"_id": key})
    sends = _recent((existing or {}).get("sends"), now)
    if sends and now - max(sends) < settings.OTP_RESEND_SECONDS:
        wait = int(settings.OTP_RESEND_SECONDS - (now - max(sends))) + 1
        raise OtpError(429, f"Please wait {wait} seconds before requesting another code.", wait)
    if len(sends) >= settings.OTP_MAX_SENDS_PER_HOUR:
        raise OtpError(429, "Too many codes requested. Please try again in an hour.", HOUR)
    code = new_code()
    sends.append(now)
    await db.auth_codes.update_one(
        {"_id": key},
        {"$set": {"userId": uid, "codeHash": _hash(uid, code), "expiresAt": now + settings.OTP_TTL_SECONDS, "attempts": 0, "sends": sends, "ttl": int(now) + HOUR}},
        upsert=True,
    )
    await _deliver(db, user, uid, code, str(identifier or ""), channel)
    return sent_message()


async def issue_code_for_user(db, user: Dict) -> str:
    now = _now()
    uid = str(user["_id"])
    code = new_code()
    await db.auth_codes.update_one(
        {"_id": user_key(uid)},
        {"$set": {"userId": uid, "codeHash": _hash(uid, code), "expiresAt": now + settings.OTP_TTL_SECONDS, "attempts": 0, "sends": [now], "ttl": int(now) + HOUR}},
        upsert=True,
    )
    return code


async def verify_code(db, identifier: str, code: str) -> Dict:
    invalid = OtpError(401, "This code is incorrect or has expired. Please request a new one.")
    user = await find_user(db, identifier)
    if not user or not user.get("isActive", True):
        raise invalid
    uid = str(user["_id"])
    key = user_key(uid)
    doc = await db.auth_codes.find_one({"_id": key})
    now = _now()
    if not doc or not doc.get("codeHash") or float(doc.get("expiresAt") or 0) < now:
        raise invalid
    attempts = int(doc.get("attempts") or 0)
    if attempts >= settings.OTP_MAX_ATTEMPTS:
        await db.auth_codes.update_one({"_id": key}, {"$unset": {"codeHash": ""}})
        raise OtpError(429, "Too many wrong attempts. Please request a new code.")
    clean = "".join(ch for ch in str(code or "") if ch.isdigit())
    if not hmac.compare_digest(doc["codeHash"], _hash(uid, clean)):
        attempts += 1
        if attempts >= settings.OTP_MAX_ATTEMPTS:
            await db.auth_codes.update_one({"_id": key}, {"$unset": {"codeHash": ""}, "$set": {"attempts": attempts}})
            raise OtpError(429, "Too many wrong attempts. Please request a new code.")
        await db.auth_codes.update_one({"_id": key}, {"$set": {"attempts": attempts}})
        left = settings.OTP_MAX_ATTEMPTS - attempts
        raise OtpError(401, f"Incorrect code. {left} attempt{'s' if left != 1 else ''} left.")
    return user


async def consume_code(db, user_id: str) -> None:
    await db.auth_codes.update_one({"_id": user_key(user_id)}, {"$unset": {"codeHash": "", "expiresAt": ""}, "$set": {"attempts": 0}})
