from typing import Dict, List, Optional

from schemas.area import AreaCreate, AreaUpdate
from utils.helpers import clean_id, get_current_timestamp


def _serialize_area(doc: Dict) -> Dict:
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    return out


async def _name_taken(db, name: str, exclude_id: Optional[str] = None) -> bool:
    target = (name or "").strip().lower()
    for area in await db.areas.find({}).to_list(length=None):
        if (area.get("name") or "").strip().lower() == target and area["_id"] != exclude_id:
            return True
    return False


async def create_area(db, data: AreaCreate) -> Dict:
    area_dict = data.model_dump()
    if await _name_taken(db, area_dict.get("name", "")):
        raise ValueError("An area with this name already exists")
    now = get_current_timestamp()
    area_dict["createdAt"] = now
    area_dict["updatedAt"] = now
    result = await db.areas.insert_one(area_dict)
    return await get_area_by_id(db, result.inserted_id)


async def get_area_by_id(db, area_id: str) -> Optional[Dict]:
    aid = clean_id(area_id)
    doc = await db.areas.find_one({"_id": aid}) if aid else None
    return _serialize_area(doc) if doc else None


async def get_all_areas(db, active_only: bool = False) -> List[Dict]:
    query: Dict = {"isActive": True} if active_only else {}
    docs = await db.areas.find(query).sort("name", 1).to_list(length=None)
    return [_serialize_area(d) for d in docs]


async def update_area(db, area_id: str, data: AreaUpdate) -> Optional[Dict]:
    aid = clean_id(area_id)
    if not aid or not await db.areas.find_one({"_id": aid}):
        return None
    update_dict = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}
    if "name" in update_dict and await _name_taken(db, update_dict["name"], aid):
        raise ValueError("An area with this name already exists")
    if update_dict:
        update_dict["updatedAt"] = get_current_timestamp()
        await db.areas.update_one({"_id": aid}, {"$set": update_dict})
    return await get_area_by_id(db, aid)


async def delete_area(db, area_id: str) -> bool:
    aid = clean_id(area_id)
    if not aid:
        return False
    if await db.people.count_documents({"areaId": aid}) > 0:
        raise ValueError("Cannot delete area while people are assigned to it")
    result = await db.areas.delete_one({"_id": aid})
    return result.deleted_count > 0
