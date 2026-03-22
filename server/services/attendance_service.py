from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from datetime import datetime
from utils.helpers import str_to_object_id, get_current_timestamp
from schemas.attendance import AttendanceRecordCreate

async def create_attendance_records(db: AsyncIOMotorDatabase, attendance_data: AttendanceRecordCreate) -> List[Dict]:
    records = []
    check_in_time = attendance_data.checkInTime or get_current_timestamp()
    
    for person_id in attendance_data.personIds:
        record = {
            "personId": ObjectId(person_id),
            "eventId": ObjectId(attendance_data.eventId),
            "checkInTime": check_in_time,
            "checkOutTime": None,
            "notes": None,
            "createdAt": get_current_timestamp()
        }
        result = await db.attendance_records.insert_one(record)
        record["id"] = str(result.inserted_id)
        record["personId"] = person_id
        record["eventId"] = attendance_data.eventId
        records.append(record)
    
    return records

async def get_attendance_by_event(db: AsyncIOMotorDatabase, event_id: str) -> List[Dict]:
    cursor = db.attendance_records.find({"eventId": str_to_object_id(event_id)})
    records = await cursor.to_list(length=1000)
    
    for record in records:
        record["id"] = str(record["_id"])
        record["personId"] = str(record["personId"])
        record["eventId"] = str(record["eventId"])
    
    return records

async def get_attendance_by_person(db: AsyncIOMotorDatabase, person_id: str) -> List[Dict]:
    cursor = db.attendance_records.find({"personId": str_to_object_id(person_id)})
    records = await cursor.to_list(length=1000)
    
    for record in records:
        record["id"] = str(record["_id"])
        record["personId"] = str(record["personId"])
        record["eventId"] = str(record["eventId"])
    
    return records

async def get_event_attendance_summary(db: AsyncIOMotorDatabase, event_id: str) -> Dict:
    from services.event_service import get_event_by_id
    
    event = await get_event_by_id(db, event_id)
    if not event:
        return None
    
    records = await get_attendance_by_event(db, event_id)
    
    return {
        "eventId": event_id,
        "eventTitle": event.get("title", ""),
        "totalAttendees": len(records),
        "records": records
    }

