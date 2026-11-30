from typing import Any, Dict, List, Optional

from config.security import get_password_hash
from utils.authz import normalize_permissions, user_doc_is_admin, user_doc_is_volunteer
from utils.helpers import clean_id, get_current_timestamp


def normalize_mobile(mobile: str) -> str:
    return "".join(ch for ch in str(mobile or "") if ch.isdigit())


def serialize_user(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not doc:
        return None
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    out["personId"] = clean_id(out.get("personId"))
    out.pop("passwordHash", None)
    out.pop("tokenVersion", None)
    out["admin"] = user_doc_is_admin(out)
    out["permissions"] = [] if out["admin"] else normalize_permissions(out.get("permissions"))
    out["volunteer"] = not out["admin"] and (len(out["permissions"]) > 0 or user_doc_is_volunteer(out))
    out["role"] = "admin" if out["admin"] else ("volunteer" if out["volunteer"] else "member")
    out["firstName"] = out.get("firstName") or "User"
    out["lastName"] = out.get("lastName") or ""
    return out


async def list_users(db) -> List[Dict]:
    users = await db.users.find({}).sort([("firstName", 1), ("lastName", 1)]).to_list(length=None)
    return [serialize_user(u) for u in users]


async def get_user_by_id(db, user_id: str) -> Optional[Dict]:
    uid = clean_id(user_id)
    return serialize_user(await db.users.find_one({"_id": uid})) if uid else None


async def get_user_by_person_id(db, person_id: str) -> Optional[Dict]:
    pid = clean_id(person_id)
    return serialize_user(await db.users.find_one({"personId": pid})) if pid else None


async def _assert_unique(db, mobile_normalized: str, email_normalized: Optional[str], person_id: Optional[str], exclude_id: Optional[str]) -> None:
    for other in await db.users.find({}).to_list(length=None):
        if other["_id"] == exclude_id:
            continue
        if mobile_normalized and other.get("mobileNormalized") == mobile_normalized:
            raise ValueError("This mobile number is already used by another account")
        if email_normalized and other.get("emailNormalized") == email_normalized:
            raise ValueError("This email is already used by another account")
        if person_id and other.get("personId") == person_id:
            raise ValueError("This person already has a login account")


async def _resolve_person(db, person_id: Optional[str]) -> Optional[Dict]:
    pid = clean_id(person_id)
    if not pid:
        return None
    person = await db.people.find_one({"_id": pid})
    if not person:
        raise ValueError("Linked person not found")
    return person


def _validate_password(password: str) -> None:
    if len(password or "") < 8:
        raise ValueError("Password must be at least 8 characters")


async def create_user(db, data: Dict[str, Any]) -> Dict:
    normalized_mobile = normalize_mobile(data.get("mobile"))
    if len(normalized_mobile) < 10:
        raise ValueError("A valid mobile number (at least 10 digits) is required")
    _validate_password(data.get("password", ""))
    person = await _resolve_person(db, data.get("personId"))
    pid = person["_id"] if person else None
    is_admin = bool(data.get("admin", False))
    permissions = [] if is_admin else normalize_permissions(data.get("permissions"))
    is_volunteer = not is_admin and (bool(data.get("volunteer", False)) or len(permissions) > 0)
    if is_volunteer and not permissions:
        raise ValueError("Volunteer must have at least one permission")
    if not is_admin and not pid:
        raise ValueError("Member and volunteer accounts must be linked to a person")
    email = (data.get("email") or (person or {}).get("email") or "").strip().lower() or None
    await _assert_unique(db, normalized_mobile, email, pid, None)
    first = data.get("firstName") or (person or {}).get("firstName") or "User"
    last = data.get("lastName") or (person or {}).get("lastName") or ""
    now = get_current_timestamp()
    doc: Dict[str, Any] = {
        "mobile": data["mobile"],
        "mobileNormalized": normalized_mobile,
        "passwordHash": get_password_hash(data["password"]),
        "admin": is_admin,
        "volunteer": is_volunteer,
        "permissions": permissions,
        "firstName": first,
        "lastName": last,
        "displayName": f"{first} {last}".strip(),
        "isActive": bool(data.get("isActive", True)),
        "tokenVersion": 0,
        "createdAt": now,
        "updatedAt": now,
    }
    if email:
        doc["emailNormalized"] = email
    if pid:
        doc["personId"] = pid
    result = await db.users.insert_one(doc)
    return await get_user_by_id(db, result.inserted_id)


async def update_user(db, user_id: str, data: Dict[str, Any]) -> Optional[Dict]:
    uid = clean_id(user_id)
    existing = await db.users.find_one({"_id": uid}) if uid else None
    if not existing:
        return None
    update: Dict[str, Any] = {"updatedAt": get_current_timestamp()}
    unset: Dict[str, str] = {}
    revoke = False
    mobile_normalized = existing.get("mobileNormalized")
    if data.get("mobile") is not None:
        mobile_normalized = normalize_mobile(data["mobile"])
        if len(mobile_normalized) < 10:
            raise ValueError("A valid mobile number (at least 10 digits) is required")
        update["mobile"] = data["mobile"]
        update["mobileNormalized"] = mobile_normalized
    if data.get("password"):
        _validate_password(data["password"])
        update["passwordHash"] = get_password_hash(data["password"])
        revoke = True
    final_admin = bool(data["admin"]) if data.get("admin") is not None else user_doc_is_admin(existing)
    final_perms = normalize_permissions(data["permissions"]) if data.get("permissions") is not None else normalize_permissions(existing.get("permissions"))
    if final_admin:
        final_perms = []
    if data.get("volunteer") is False and data.get("permissions") is None:
        final_perms = []
    final_volunteer = not final_admin and len(final_perms) > 0
    if data.get("volunteer") is True and not final_perms and not final_admin:
        raise ValueError("Volunteer must have at least one permission")
    if (final_admin, final_volunteer, final_perms) != (user_doc_is_admin(existing), bool(existing.get("volunteer")), normalize_permissions(existing.get("permissions"))):
        revoke = True
    update.update({"admin": final_admin, "volunteer": final_volunteer, "permissions": final_perms})
    final_person = existing.get("personId")
    if "personId" in data:
        person = await _resolve_person(db, data.get("personId"))
        final_person = person["_id"] if person else None
        if final_person:
            update["personId"] = final_person
        else:
            unset["personId"] = ""
    if not final_admin and not final_person:
        raise ValueError("Member and volunteer accounts must be linked to a person")
    for key in ("firstName", "lastName"):
        if data.get(key) is not None:
            update[key] = data[key]
    if data.get("firstName") is not None or data.get("lastName") is not None:
        update["displayName"] = f"{update.get('firstName', existing.get('firstName', ''))} {update.get('lastName', existing.get('lastName', ''))}".strip()
    if data.get("email") is not None:
        email = data["email"].strip().lower()
        if email:
            update["emailNormalized"] = email
        else:
            unset["emailNormalized"] = ""
    if data.get("isActive") is not None:
        update["isActive"] = bool(data["isActive"])
        if not update["isActive"]:
            revoke = True
    await _assert_unique(db, mobile_normalized, update.get("emailNormalized"), final_person if "personId" in data else None, uid)
    if revoke:
        update["tokenVersion"] = int(existing.get("tokenVersion") or 0) + 1
    ops: Dict[str, Any] = {"$set": update}
    if unset:
        ops["$unset"] = unset
    await db.users.update_one({"_id": uid}, ops)
    return await get_user_by_id(db, uid)


async def delete_user(db, user_id: str) -> bool:
    uid = clean_id(user_id)
    if not uid:
        return False
    result = await db.users.delete_one({"_id": uid})
    if result.deleted_count:
        await db.push_subscriptions.delete_many({"userId": uid})
    return result.deleted_count > 0


async def count_active_admins(db) -> int:
    users = await db.users.find({"isActive": True}).to_list(length=None)
    return sum(1 for u in users if user_doc_is_admin(u))


async def upsert_member_account(db, person_id: str, password: Optional[str], mobile: Optional[str] = None) -> Optional[Dict]:
    person = await _resolve_person(db, person_id)
    if not person:
        raise ValueError("Person not found")
    login_mobile = mobile or person.get("mobilePhone") or person.get("phone") or ""
    existing = await db.users.find_one({"personId": person["_id"]})
    if existing:
        payload: Dict[str, Any] = {"mobile": login_mobile, "firstName": person.get("firstName"), "lastName": person.get("lastName")}
        if password:
            payload["password"] = password
        return await update_user(db, existing["_id"], payload)
    if not password:
        return None
    return await create_user(
        db,
        {
            "mobile": login_mobile,
            "password": password,
            "admin": False,
            "permissions": [],
            "firstName": person.get("firstName"),
            "lastName": person.get("lastName"),
            "personId": person["_id"],
            "isActive": True,
        },
    )
