import asyncio
import hashlib
import json
import logging
from typing import Dict, Iterable, List, Optional

from config.settings import settings
from utils.authz import user_doc_is_admin
from utils.helpers import clean_id, get_current_timestamp

logger = logging.getLogger(__name__)

SECTION_PATHS = {
    "announcements": {"admin": "/admin/announcements", "volunteer": "/volunteer/announcements", "member": "/user/announcements"},
    "events": {"admin": "/admin/events", "volunteer": "/volunteer/events", "member": "/user/events"},
    "tasks": {"admin": "/admin/tasks", "volunteer": "/volunteer/tasks", "member": "/user/tasks"},
    "blessings": {"admin": "/admin/blessings", "volunteer": "/volunteer/blessings", "member": "/user/blessings"},
    "dashboard": {"admin": "/admin/dashboard", "volunteer": "/volunteer", "member": "/user/dashboard"},
}


def subscription_id(endpoint: str) -> str:
    return hashlib.sha256(endpoint.encode("utf-8")).hexdigest()[:32]


def _role(user: Dict) -> str:
    if user_doc_is_admin(user):
        return "admin"
    if user.get("permissions"):
        return "volunteer"
    return "member"


async def save_subscription(db, user: Dict, subscription: Dict, user_agent: Optional[str]) -> Dict:
    endpoint = subscription["endpoint"]
    sid = subscription_id(endpoint)
    now = get_current_timestamp()
    doc = {
        "endpoint": endpoint,
        "keys": {"p256dh": subscription["keys"]["p256dh"], "auth": subscription["keys"]["auth"]},
        "userId": str(user["_id"]),
        "personId": clean_id(user.get("personId")),
        "userAgent": (user_agent or "")[:300],
        "updatedAt": now,
    }
    existing = await db.push_subscriptions.find_one({"_id": sid})
    if existing:
        await db.push_subscriptions.update_one({"_id": sid}, {"$set": doc})
    else:
        await db.push_subscriptions.insert_one({"_id": sid, "createdAt": now, **doc})
    return {"id": sid}


async def remove_subscription(db, user: Dict, endpoint: str) -> bool:
    sid = subscription_id(endpoint)
    result = await db.push_subscriptions.delete_one({"_id": sid, "userId": str(user["_id"])})
    return result.deleted_count > 0


async def count_user_subscriptions(db, user_id: str) -> int:
    return await db.push_subscriptions.count_documents({"userId": user_id})


def _send_one(sub: Dict, payload: str) -> Optional[int]:
    from pywebpush import WebPushException, webpush

    try:
        webpush(
            subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
            data=payload,
            vapid_private_key=settings.VAPID_PRIVATE_KEY,
            vapid_claims={"sub": settings.VAPID_SUBJECT},
            ttl=86400,
        )
        return 201
    except WebPushException as exc:
        status = exc.response.status_code if exc.response is not None else None
        logger.warning("Push delivery failed (%s) for subscription %s", status, sub.get("_id"))
        return status
    except Exception:
        logger.exception("Push delivery error for subscription %s", sub.get("_id"))
        return None


async def _target_users(db, audience: Dict) -> List[Dict]:
    users = await db.users.find({"isActive": True}).to_list(length=None)
    exclude = audience.get("exclude_user_id")
    if audience.get("all"):
        selected = users
    else:
        person_ids = set(audience.get("person_ids") or [])
        user_ids = set(audience.get("user_ids") or [])
        roles = set(audience.get("roles") or [])
        selected = [
            u for u in users
            if u["_id"] in user_ids or (u.get("personId") and u["personId"] in person_ids) or _role(u) in roles
        ]
    return [u for u in selected if u["_id"] != exclude]


async def send_notification(db, audience: Dict, title: str, body: str, section: str, tag: Optional[str] = None) -> Dict[str, int]:
    if not settings.push_enabled:
        return {"sent": 0, "failed": 0, "removed": 0}
    users = await _target_users(db, audience)
    by_id = {u["_id"]: u for u in users}
    if not by_id:
        return {"sent": 0, "failed": 0, "removed": 0}
    subs = [s for s in await db.push_subscriptions.find({}).to_list(length=None) if s.get("userId") in by_id]
    sent = failed = removed = 0
    for sub in subs:
        role = _role(by_id[sub["userId"]])
        url = SECTION_PATHS.get(section, SECTION_PATHS["dashboard"])[role]
        payload = json.dumps({"title": title, "body": body[:240], "url": url, "tag": tag or section})
        status = await asyncio.to_thread(_send_one, sub, payload)
        if status in (200, 201, 202):
            sent += 1
        elif status in (404, 410):
            await db.push_subscriptions.delete_one({"_id": sub["_id"]})
            removed += 1
        else:
            failed += 1
    return {"sent": sent, "failed": failed, "removed": removed}


async def notify_safely(db, audience: Dict, title: str, body: str, section: str, tag: Optional[str] = None) -> None:
    try:
        await send_notification(db, audience, title, body, section, tag)
    except Exception:
        logger.exception("Notification dispatch failed for %s", section)


async def group_member_person_ids(db, group_id: Optional[str]) -> List[str]:
    gid = clean_id(group_id)
    group = await db.groups.find_one({"_id": gid}) if gid else None
    return list(group.get("memberIds") or []) if group else []


def unique(ids: Iterable[str]) -> List[str]:
    return list(dict.fromkeys(i for i in ids if i))
