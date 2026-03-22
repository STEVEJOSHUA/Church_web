from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from datetime import datetime
from utils.helpers import str_to_object_id, get_current_timestamp
from schemas.announcement import AnnouncementCreate, AnnouncementUpdate

async def create_announcement(db: AsyncIOMotorDatabase, announcement_data: AnnouncementCreate, created_by: str) -> Dict:
    announcement_dict = announcement_data.model_dump()
    announcement_dict["createdBy"] = ObjectId(created_by)
    announcement_dict["isActive"] = True
    announcement_dict["createdAt"] = get_current_timestamp()
    
    result = await db.announcements.insert_one(announcement_dict)
    announcement = await db.announcements.find_one({"_id": result.inserted_id})
    announcement["id"] = str(announcement["_id"])
    announcement["createdBy"] = str(announcement["createdBy"])
    return announcement

async def get_announcement_by_id(db: AsyncIOMotorDatabase, announcement_id: str) -> Optional[Dict]:
    announcement = await db.announcements.find_one({"_id": str_to_object_id(announcement_id)})
    if announcement:
        announcement["id"] = str(announcement["_id"])
        announcement["createdBy"] = str(announcement["createdBy"])
    return announcement

async def get_all_announcements(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, include_expired: bool = False) -> List[Dict]:
    query = {"isActive": True}
    if not include_expired:
        query["$or"] = [
            {"expiresAt": {"$exists": False}},
            {"expiresAt": None},
            {"expiresAt": {"$gte": get_current_timestamp()}}
        ]
    
    cursor = db.announcements.find(query).sort("createdAt", -1).skip(skip).limit(limit)
    announcements = await cursor.to_list(length=limit)
    
    for announcement in announcements:
        announcement["id"] = str(announcement["_id"])
        announcement["createdBy"] = str(announcement["createdBy"])
    
    return announcements

async def update_announcement(db: AsyncIOMotorDatabase, announcement_id: str, announcement_data: AnnouncementUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in announcement_data.model_dump(exclude_unset=True).items() if v is not None}
    
    await db.announcements.update_one(
        {"_id": str_to_object_id(announcement_id)},
        {"$set": update_dict}
    )
    
    return await get_announcement_by_id(db, announcement_id)

async def delete_announcement(db: AsyncIOMotorDatabase, announcement_id: str) -> bool:
    result = await db.announcements.update_one(
        {"_id": str_to_object_id(announcement_id)},
        {"$set": {"isActive": False}}
    )
    return result.modified_count > 0

