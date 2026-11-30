from typing import Dict, List, Optional

from schemas.blessing import BlessingRequestCreate, BlessingRequestReply, BlessingRequestStatusUpdate
from utils.helpers import clean_id, get_current_timestamp


def serialize_blessing(blessing: Optional[Dict]) -> Optional[Dict]:
    if not blessing:
        return None
    out = dict(blessing)
    out["id"] = str(out["_id"])
    out["personId"] = clean_id(out.get("personId"))
    out["repliedBy"] = clean_id(out.get("repliedBy"))
    return out


async def create_blessing_request(db, blessing_data: BlessingRequestCreate, person_id: str) -> Dict:
    blessing_dict = blessing_data.model_dump()
    blessing_dict["personId"] = person_id
    blessing_dict["status"] = "pending"
    now = get_current_timestamp()
    blessing_dict["createdAt"] = now
    blessing_dict["updatedAt"] = now
    result = await db.blessing_requests.insert_one(blessing_dict)
    return await get_blessing_by_id(db, result.inserted_id)


async def get_blessing_by_id(db, blessing_id: str) -> Optional[Dict]:
    bid = clean_id(blessing_id)
    if not bid:
        return None
    return serialize_blessing(await db.blessing_requests.find_one({"_id": bid}))


async def get_all_blessings(db, skip: int = 0, limit: int = 100, person_id: Optional[str] = None, status: Optional[str] = None) -> List[Dict]:
    status = None if status in (None, "", "all") else status
    query: Dict = {}
    if person_id:
        query["personId"] = person_id
    if status:
        query["status"] = status
    blessings = await db.blessing_requests.find(query).sort("createdAt", -1).skip(skip).limit(limit).to_list(length=limit)
    return [serialize_blessing(b) for b in blessings]


async def reply_to_blessing(db, blessing_id: str, reply_data: BlessingRequestReply, replied_by_person: Optional[str], replied_by_name: Optional[str] = None) -> Optional[Dict]:
    bid = clean_id(blessing_id)
    if not bid or not await db.blessing_requests.find_one({"_id": bid}):
        return None
    update_dict = reply_data.model_dump()
    now = get_current_timestamp()
    update_dict.update({
        "repliedBy": clean_id(replied_by_person),
        "repliedByName": replied_by_name,
        "repliedAt": now,
        "status": "replied",
        "updatedAt": now,
    })
    await db.blessing_requests.update_one({"_id": bid}, {"$set": update_dict})
    return await get_blessing_by_id(db, bid)


async def update_blessing_status(db, blessing_id: str, status_data: BlessingRequestStatusUpdate) -> Optional[Dict]:
    bid = clean_id(blessing_id)
    if not bid or not await db.blessing_requests.find_one({"_id": bid}):
        return None
    update_dict = status_data.model_dump()
    update_dict["updatedAt"] = get_current_timestamp()
    await db.blessing_requests.update_one({"_id": bid}, {"$set": update_dict})
    return await get_blessing_by_id(db, bid)
