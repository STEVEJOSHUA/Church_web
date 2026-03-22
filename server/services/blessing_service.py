from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from utils.helpers import str_to_object_id, get_current_timestamp
from schemas.blessing import BlessingRequestCreate, BlessingRequestReply, BlessingRequestStatusUpdate

async def create_blessing_request(db: AsyncIOMotorDatabase, blessing_data: BlessingRequestCreate, person_id: str) -> Dict:
    blessing_dict = blessing_data.model_dump()
    blessing_dict["personId"] = ObjectId(person_id)
    blessing_dict["status"] = "pending"
    blessing_dict["createdAt"] = get_current_timestamp()
    blessing_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.blessing_requests.insert_one(blessing_dict)
    blessing = await db.blessing_requests.find_one({"_id": result.inserted_id})
    blessing["id"] = str(blessing["_id"])
    blessing["personId"] = str(blessing["personId"])
    if blessing.get("repliedBy"):
        blessing["repliedBy"] = str(blessing["repliedBy"])
    return blessing

async def get_blessing_by_id(db: AsyncIOMotorDatabase, blessing_id: str) -> Optional[Dict]:
    blessing = await db.blessing_requests.find_one({"_id": str_to_object_id(blessing_id)})
    if blessing:
        blessing["id"] = str(blessing["_id"])
        blessing["personId"] = str(blessing["personId"])
        if blessing.get("repliedBy"):
            blessing["repliedBy"] = str(blessing["repliedBy"])
    return blessing

async def get_all_blessings(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, person_id: Optional[str] = None, status: Optional[str] = None) -> List[Dict]:
    query = {}
    if person_id:
        query["personId"] = ObjectId(person_id)
    if status:
        query["status"] = status
    
    cursor = db.blessing_requests.find(query).sort("createdAt", -1).skip(skip).limit(limit)
    blessings = await cursor.to_list(length=limit)
    
    for blessing in blessings:
        blessing["id"] = str(blessing["_id"])
        blessing["personId"] = str(blessing["personId"])
        if blessing.get("repliedBy"):
            blessing["repliedBy"] = str(blessing["repliedBy"])
    
    return blessings

async def reply_to_blessing(db: AsyncIOMotorDatabase, blessing_id: str, reply_data: BlessingRequestReply, replied_by: str) -> Optional[Dict]:
    update_dict = reply_data.model_dump()
    update_dict["repliedBy"] = ObjectId(replied_by)
    update_dict["repliedAt"] = get_current_timestamp()
    update_dict["status"] = "replied"
    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.blessing_requests.update_one(
        {"_id": str_to_object_id(blessing_id)},
        {"$set": update_dict}
    )
    
    return await get_blessing_by_id(db, blessing_id)

async def update_blessing_status(db: AsyncIOMotorDatabase, blessing_id: str, status_data: BlessingRequestStatusUpdate) -> Optional[Dict]:
    update_dict = status_data.model_dump()
    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.blessing_requests.update_one(
        {"_id": str_to_object_id(blessing_id)},
        {"$set": update_dict}
    )
    
    return await get_blessing_by_id(db, blessing_id)

