from typing import Dict, List, Optional

from schemas.announcement import AnnouncementCreate, AnnouncementUpdate
from utils.helpers import clean_id, get_current_timestamp


def serialize_announcement(doc: Optional[Dict]) -> Optional[Dict]:
    if not doc:
        return None
    out = dict(doc)
    out["id"] = str(out["_id"])
    out["createdBy"] = clean_id(out.get("createdBy"))
    return out


async def create_announcement(db, announcement_data: AnnouncementCreate, created_by_person: Optional[str], created_by_user: Optional[str] = None, created_by_name: Optional[str] = None) -> Dict:
    announcement_dict = announcement_data.model_dump()
    announcement_dict["createdBy"] = clean_id(created_by_person)
    announcement_dict["createdByUserId"] = created_by_user
    announcement_dict["createdByName"] = created_by_name
    announcement_dict["isActive"] = True
    now = get_current_timestamp()
    announcement_dict["createdAt"] = now
    announcement_dict["updatedAt"] = now
    result = await db.announcements.insert_one(announcement_dict)
    return await get_announcement_by_id(db, result.inserted_id)


async def get_announcement_by_id(db, announcement_id: str) -> Optional[Dict]:
    aid = clean_id(announcement_id)
    if not aid:
        return None
    doc = await db.announcements.find_one({"_id": aid, "isActive": True})
    return serialize_announcement(doc)


async def get_all_announcements(db, skip: int = 0, limit: int = 100, include_expired: bool = False) -> List[Dict]:
    query: Dict = {"isActive": True}
    if not include_expired:
        query["$or"] = [{"expiresAt": None}, {"expiresAt": {"$gte": get_current_timestamp()}}]
    docs = await db.announcements.find(query).sort("createdAt", -1).to_list(length=None)
    rank = {"urgent": 0, "important": 1, "normal": 2}
    docs.sort(key=lambda d: rank.get(d.get("priority"), 2))
    return [serialize_announcement(a) for a in docs[skip: skip + limit]]


async def update_announcement(db, announcement_id: str, announcement_data: AnnouncementUpdate) -> Optional[Dict]:
    aid = clean_id(announcement_id)
    if not aid or not await db.announcements.find_one({"_id": aid, "isActive": True}):
        return None
    raw = announcement_data.model_dump(exclude_unset=True)
    update_dict = {k: v for k, v in raw.items() if v is not None}
    ops: Dict = {"$set": {**update_dict, "updatedAt": get_current_timestamp()}}
    unset = {k: "" for k, v in raw.items() if v is None and k in ("expiresAt", "imageUrl", "image")}
    if unset:
        ops["$unset"] = unset
    await db.announcements.update_one({"_id": aid}, ops)
    return await get_announcement_by_id(db, aid)


async def delete_announcement(db, announcement_id: str) -> bool:
    aid = clean_id(announcement_id)
    if not aid:
        return False
    result = await db.announcements.update_one({"_id": aid, "isActive": True}, {"$set": {"isActive": False, "updatedAt": get_current_timestamp()}})
    return result.modified_count > 0
