from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from datetime import datetime
from utils.helpers import str_to_object_id, get_current_timestamp, coerce_date_fields_to_datetime
from utils.time_utils import ist_today, storage_calendar_date
from schemas.event import EventCreate, EventUpdate


async def refresh_event_statuses(db: AsyncIOMotorDatabase) -> None:
    """Mark events completed when their stored end *calendar date* is before today in IST."""
    now = get_current_timestamp()
    today_ist = ist_today()
    cursor = await db.events.find({"status": {"$in": ["upcoming", "ongoing"]}}).to_list(length=5000)
    to_complete = []
    for ev in cursor:
        end_cal = storage_calendar_date(ev.get("endDate"))
        if end_cal is None:
            continue
        if end_cal < today_ist:
            to_complete.append(ev["_id"])
    if to_complete:
        await db.events.update_many(
            {"_id": {"$in": to_complete}},
            {"$set": {"status": "completed", "updatedAt": now}},
        )


async def create_event(db: AsyncIOMotorDatabase, event_data: EventCreate, created_by: str) -> Dict:
    event_dict = event_data.model_dump()
    coerce_date_fields_to_datetime(event_dict, ("startDate", "endDate"))
    if event_dict.get("groupId"):
        event_dict["groupId"] = ObjectId(event_dict["groupId"])
    event_dict["createdBy"] = ObjectId(created_by)
    event_dict["attendeeIds"] = []
    event_dict["attendeeCount"] = 0
    event_dict["createdAt"] = get_current_timestamp()
    event_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.events.insert_one(event_dict)
    event = await db.events.find_one({"_id": result.inserted_id})
    event["id"] = str(event["_id"])
    if event.get("groupId"):
        event["groupId"] = str(event["groupId"])
    event["attendeeIds"] = [str(aid) for aid in event["attendeeIds"]]
    event["createdBy"] = str(event["createdBy"])
    return event

async def get_event_by_id(db: AsyncIOMotorDatabase, event_id: str) -> Optional[Dict]:
    from utils.helpers import safe_object_id_to_str
    await refresh_event_statuses(db)
    event = await db.events.find_one({"_id": str_to_object_id(event_id)})
    if event:
        event["id"] = str(event["_id"])
        if event.get("groupId"):
            event["groupId"] = safe_object_id_to_str(event["groupId"])
        event["attendeeIds"] = [str(aid) for aid in event.get("attendeeIds", [])]
        event["createdBy"] = str(event["createdBy"])
    return event

async def get_all_events(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, status: Optional[str] = None, is_public: Optional[bool] = None) -> tuple[List[Dict], int]:
    from utils.helpers import safe_object_id_to_str
    await refresh_event_statuses(db)
    query = {}
    if status:
        query["status"] = status
    if is_public is not None:
        query["isPublic"] = is_public
    
    total = await db.events.count_documents(query)
    cursor = db.events.find(query).sort("startDate", 1).skip(skip).limit(limit)
    events = await cursor.to_list(length=limit)
    
    for event in events:
        event["id"] = str(event["_id"])
        if event.get("groupId"):
            event["groupId"] = safe_object_id_to_str(event["groupId"])
        event["attendeeIds"] = [str(aid) for aid in event.get("attendeeIds", [])]
        event["createdBy"] = str(event["createdBy"])
    
    return events, total

async def update_event(db: AsyncIOMotorDatabase, event_id: str, event_data: EventUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in event_data.model_dump(exclude_unset=True).items() if v is not None}
    
    if "groupId" in update_dict and update_dict["groupId"]:
        update_dict["groupId"] = ObjectId(update_dict["groupId"])
    coerce_date_fields_to_datetime(update_dict, ("startDate", "endDate"))

    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.events.update_one(
        {"_id": str_to_object_id(event_id)},
        {"$set": update_dict}
    )
    
    return await get_event_by_id(db, event_id)

async def delete_event(db: AsyncIOMotorDatabase, event_id: str) -> bool:
    result = await db.events.delete_one({"_id": str_to_object_id(event_id)})
    return result.deleted_count > 0

async def rsvp_to_event(db: AsyncIOMotorDatabase, event_id: str, person_id: str) -> Optional[Dict]:
    person_obj_id = ObjectId(person_id)
    result = await db.events.update_one(
        {"_id": str_to_object_id(event_id), "attendeeIds": {"$ne": person_obj_id}},
        {
            "$addToSet": {"attendeeIds": person_obj_id},
            "$inc": {"attendeeCount": 1},
            "$set": {"updatedAt": get_current_timestamp()}
        }
    )
    
    if result.matched_count == 0:
        event = await get_event_by_id(db, event_id)
        if event:
            attendee_ids = [str(aid) for aid in event.get("attendeeIds", [])]
            if person_id in attendee_ids:
                return event
        return None
    
    return await get_event_by_id(db, event_id)

async def cancel_rsvp(db: AsyncIOMotorDatabase, event_id: str, person_id: str) -> Optional[Dict]:
    person_obj_id = ObjectId(person_id)
    await db.events.update_one(
        {"_id": str_to_object_id(event_id)},
        {
            "$pull": {"attendeeIds": person_obj_id},
            "$inc": {"attendeeCount": -1},
            "$set": {"updatedAt": get_current_timestamp()}
        }
    )
    
    return await get_event_by_id(db, event_id)

