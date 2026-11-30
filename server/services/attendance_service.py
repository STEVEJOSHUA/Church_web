from typing import Dict, List, Optional

from schemas.attendance import AttendanceRecordCreate
from utils.helpers import clean_id, get_current_timestamp


def serialize_record(record: Dict) -> Dict:
    out = dict(record)
    out["id"] = str(out["_id"])
    out["personId"] = clean_id(out.get("personId"))
    out["eventId"] = clean_id(out.get("eventId"))
    return out


async def create_attendance_records(db, attendance_data: AttendanceRecordCreate, recorded_by: Optional[str] = None) -> Dict:
    event_id = clean_id(attendance_data.eventId)
    if not event_id or not await db.events.find_one({"_id": event_id}):
        raise LookupError("Event not found")
    person_ids = list(dict.fromkeys(p for p in (clean_id(x) for x in attendance_data.personIds) if p))
    if not person_ids:
        raise ValueError("Select at least one person")
    found = {d["_id"] for d in await db.people.find({"_id": {"$in": person_ids}}).to_list(length=None)}
    unknown = [p for p in person_ids if p not in found]
    if unknown:
        raise ValueError("One or more selected people no longer exist")
    existing = {r["personId"] for r in await db.attendance_records.find({"eventId": event_id}).to_list(length=None)}
    check_in_time = attendance_data.checkInTime or get_current_timestamp()
    created: List[Dict] = []
    skipped: List[str] = []
    for pid in person_ids:
        if pid in existing:
            skipped.append(pid)
            continue
        record = {
            "personId": pid,
            "eventId": event_id,
            "checkInTime": check_in_time,
            "checkOutTime": None,
            "notes": None,
            "recordedBy": recorded_by,
            "createdAt": get_current_timestamp(),
        }
        await db.attendance_records.insert_one(record)
        created.append(serialize_record(record))
    return {"created": created, "skipped": skipped}


async def remove_attendance_record(db, event_id: str, person_id: str) -> bool:
    result = await db.attendance_records.delete_many({"eventId": clean_id(event_id), "personId": clean_id(person_id)})
    return result.deleted_count > 0


async def get_attendance_by_event(db, event_id: str) -> List[Dict]:
    eid = clean_id(event_id)
    records = await db.attendance_records.find({"eventId": eid}).sort("checkInTime", 1).to_list(length=None)
    return [serialize_record(r) for r in records]


async def get_attendance_by_person(db, person_id: str) -> List[Dict]:
    pid = clean_id(person_id)
    records = await db.attendance_records.find({"personId": pid}).sort("checkInTime", -1).to_list(length=None)
    return [serialize_record(r) for r in records]


async def get_event_attendance_summary(db, event_id: str) -> Optional[Dict]:
    from services.event_service import get_event_by_id

    event = await get_event_by_id(db, event_id)
    if not event:
        return None
    records = await get_attendance_by_event(db, event["id"])
    return {"eventId": event["id"], "eventTitle": event.get("title", ""), "totalAttendees": len(records), "records": records}
