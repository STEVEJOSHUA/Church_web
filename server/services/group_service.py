from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from utils.helpers import str_to_object_id, get_current_timestamp
from schemas.group import GroupCreate, GroupUpdate


def _serialize_group_doc(group: Dict) -> Dict:
    out = dict(group)
    out["id"] = str(out.pop("_id"))
    out["memberIds"] = [str(mid) for mid in out.get("memberIds", [])]
    if out.get("leaderId"):
        out["leaderId"] = str(out["leaderId"])
    return out


async def get_groups_for_person(
    db: AsyncIOMotorDatabase,
    person_id: str,
    skip: int = 0,
    limit: int = 100,
    category: Optional[str] = None,
) -> List[Dict]:
    try:
        oid = ObjectId(person_id)
    except Exception:
        return []
    query: Dict = {"memberIds": oid}
    if category:
        query["category"] = category
    cursor = db.groups.find(query).skip(skip).limit(limit)
    raw = await cursor.to_list(length=limit)
    return [_serialize_group_doc(g) for g in raw]


async def create_group(db: AsyncIOMotorDatabase, group_data: GroupCreate) -> Dict:
    group_dict = group_data.model_dump()
    group_dict["memberIds"] = [ObjectId(mid) for mid in group_dict.get("memberIds", [])]
    if group_dict.get("leaderId"):
        group_dict["leaderId"] = ObjectId(group_dict["leaderId"])
    group_dict["memberCount"] = len(group_dict["memberIds"])
    group_dict["createdAt"] = get_current_timestamp()
    group_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.groups.insert_one(group_dict)
    group = await db.groups.find_one({"_id": result.inserted_id})
    return _serialize_group_doc(group)

async def get_group_by_id(db: AsyncIOMotorDatabase, group_id: str) -> Optional[Dict]:
    group = await db.groups.find_one({"_id": str_to_object_id(group_id)})
    if group:
        return _serialize_group_doc(group)
    return None

async def get_all_groups(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, category: Optional[str] = None) -> List[Dict]:
    query = {}
    if category:
        query["category"] = category
    
    cursor = db.groups.find(query).skip(skip).limit(limit)
    groups = await cursor.to_list(length=limit)
    return [_serialize_group_doc(g) for g in groups]

async def update_group(db: AsyncIOMotorDatabase, group_id: str, group_data: GroupUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in group_data.model_dump(exclude_unset=True).items() if v is not None}
    
    if "memberIds" in update_dict:
        update_dict["memberIds"] = [ObjectId(mid) for mid in update_dict["memberIds"]]
        update_dict["memberCount"] = len(update_dict["memberIds"])
    if "leaderId" in update_dict and update_dict["leaderId"]:
        update_dict["leaderId"] = ObjectId(update_dict["leaderId"])
    
    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.groups.update_one(
        {"_id": str_to_object_id(group_id)},
        {"$set": update_dict}
    )
    
    return await get_group_by_id(db, group_id)

async def delete_group(db: AsyncIOMotorDatabase, group_id: str) -> bool:
    result = await db.groups.delete_one({"_id": str_to_object_id(group_id)})
    return result.deleted_count > 0

async def add_member_to_group(db: AsyncIOMotorDatabase, group_id: str, person_id: str) -> Optional[Dict]:
    person_obj_id = ObjectId(person_id)
    await db.groups.update_one(
        {"_id": str_to_object_id(group_id)},
        {"$addToSet": {"memberIds": person_obj_id}, "$set": {"updatedAt": get_current_timestamp()}}
    )
    
    group = await get_group_by_id(db, group_id)
    if group:
        group["memberCount"] = len(group["memberIds"])
        await db.groups.update_one(
            {"_id": str_to_object_id(group_id)},
            {"$set": {"memberCount": group["memberCount"]}}
        )
    
    return await get_group_by_id(db, group_id)

async def remove_member_from_group(db: AsyncIOMotorDatabase, group_id: str, person_id: str) -> Optional[Dict]:
    person_obj_id = ObjectId(person_id)
    await db.groups.update_one(
        {"_id": str_to_object_id(group_id)},
        {"$pull": {"memberIds": person_obj_id}, "$set": {"updatedAt": get_current_timestamp()}}
    )
    
    group = await get_group_by_id(db, group_id)
    if group:
        group["memberCount"] = len(group["memberIds"])
        await db.groups.update_one(
            {"_id": str_to_object_id(group_id)},
            {"$set": {"memberCount": group["memberCount"]}}
        )
    
    return await get_group_by_id(db, group_id)

