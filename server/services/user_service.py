from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict, Any
from config.security import get_password_hash
from utils.helpers import get_current_timestamp
from utils.authz import user_doc_is_admin


def _serialize_user(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return doc
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    if out.get("personId"):
        out["personId"] = str(out["personId"])
    else:
        out["personId"] = None
    out.pop("passwordHash", None)
    out["admin"] = user_doc_is_admin(out)
    em = out.get("email") or ""
    out["firstName"] = out.get("firstName") or (em.split("@")[0] if em else "") or "User"
    out["lastName"] = out.get("lastName") or ""
    return out


async def list_users(db: AsyncIOMotorDatabase) -> List[Dict]:
    cursor = db.users.find({}).sort("email", 1)
    users = await cursor.to_list(length=5000)
    return [_serialize_user(u) for u in users]


async def get_user_by_id(db: AsyncIOMotorDatabase, user_id: str) -> Optional[Dict]:
    try:
        doc = await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        return None
    return _serialize_user(doc) if doc else None


async def create_user(db: AsyncIOMotorDatabase, data: Dict[str, Any]) -> Dict:
    existing = await db.users.find_one({"email": data["email"]})
    if existing:
        raise ValueError("Email already registered")
    now = datetime.utcnow()
    doc = {
        "email": data["email"],
        "passwordHash": get_password_hash(data["password"]),
        "admin": bool(data.get("admin", False)),
        "firstName": data["firstName"],
        "lastName": data["lastName"],
        "displayName": f"{data['firstName']} {data['lastName']}".strip(),
        "isActive": data.get("isActive", True),
        "createdAt": now,
        "updatedAt": now,
    }
    pid = data.get("personId")
    if pid:
        doc["personId"] = ObjectId(pid)
    result = await db.users.insert_one(doc)
    created = await db.users.find_one({"_id": result.inserted_id})
    return _serialize_user(created)


async def update_user(db: AsyncIOMotorDatabase, user_id: str, data: Dict[str, Any]) -> Optional[Dict]:
    try:
        oid = ObjectId(user_id)
    except Exception:
        return None
    existing = await db.users.find_one({"_id": oid})
    if not existing:
        return None
    update: Dict[str, Any] = {"updatedAt": get_current_timestamp()}
    unset_fields: Dict[str, str] = {}
    if data.get("email") is not None:
        other = await db.users.find_one({"email": data["email"], "_id": {"$ne": oid}})
        if other:
            raise ValueError("Email already registered")
        update["email"] = data["email"]
    if data.get("password"):
        update["passwordHash"] = get_password_hash(data["password"])
    if data.get("admin") is not None:
        update["admin"] = bool(data["admin"])
    if data.get("firstName") is not None:
        update["firstName"] = data["firstName"]
    if data.get("lastName") is not None:
        update["lastName"] = data["lastName"]
    if data.get("firstName") is not None or data.get("lastName") is not None:
        fn = data.get("firstName", existing.get("firstName", ""))
        ln = data.get("lastName", existing.get("lastName", ""))
        update["displayName"] = f"{fn} {ln}".strip()
    if "personId" in data:
        if data["personId"]:
            update["personId"] = ObjectId(data["personId"])
        else:
            unset_fields["personId"] = ""
    if data.get("isActive") is not None:
        update["isActive"] = bool(data["isActive"])
    ops: Dict[str, Any] = {}
    if update:
        ops["$set"] = update
    if unset_fields:
        ops["$unset"] = unset_fields
    if ops:
        await db.users.update_one({"_id": oid}, ops)
    doc = await db.users.find_one({"_id": oid})
    return _serialize_user(doc)
