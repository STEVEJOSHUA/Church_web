from typing import Dict, List, Optional

from schemas.event import EventCreate, EventUpdate
from utils.helpers import clean_id, coerce_date_fields_to_datetime, get_current_timestamp
from utils.time_utils import ist_today, storage_calendar_date


def effective_status(event: Dict) -> str:
    stored = event.get("status") or "upcoming"
    if stored == "cancelled":
        return "cancelled"
    today = ist_today()
    start = storage_calendar_date(event.get("startDate"))
    end = storage_calendar_date(event.get("endDate")) or start
    if end and end < today:
        return "completed"
    if start and start <= today:
        return "ongoing"
    return "upcoming"


def serialize_event(event: Optional[Dict]) -> Optional[Dict]:
    if not event:
        return None
    out = dict(event)
    out["id"] = str(out["_id"])
    out["groupId"] = clean_id(out.get("groupId"))
    out["attendeeIds"] = [str(a) for a in out.get("attendeeIds") or []]
    out["attendeeCount"] = len(out["attendeeIds"])
    out["createdBy"] = clean_id(out.get("createdBy"))
    out["status"] = effective_status(out)
    return out


def _validate_dates(data: Dict) -> None:
    start, end = data.get("startDate"), data.get("endDate")
    if start and end and end < start:
        raise ValueError("End date cannot be before the start date")


async def _validate_group(db, group_id: Optional[str]) -> Optional[str]:
    gid = clean_id(group_id)
    if gid and not await db.groups.find_one({"_id": gid}):
        raise ValueError("Selected group does not exist")
    return gid


async def create_event(db, event_data: EventCreate, created_by_person: Optional[str], created_by_user: Optional[str] = None, created_by_name: Optional[str] = None) -> Dict:
    event_dict = event_data.model_dump()
    coerce_date_fields_to_datetime(event_dict, ("startDate", "endDate"))
    _validate_dates(event_dict)
    event_dict["groupId"] = await _validate_group(db, event_dict.get("groupId"))
    if event_dict.get("status") != "cancelled":
        event_dict["status"] = "upcoming"
    event_dict["createdBy"] = clean_id(created_by_person)
    event_dict["createdByUserId"] = created_by_user
    event_dict["createdByName"] = created_by_name
    event_dict["attendeeIds"] = []
    event_dict["attendeeCount"] = 0
    now = get_current_timestamp()
    event_dict["createdAt"] = now
    event_dict["updatedAt"] = now
    result = await db.events.insert_one(event_dict)
    return await get_event_by_id(db, result.inserted_id)


async def get_event_by_id(db, event_id: str) -> Optional[Dict]:
    eid = clean_id(event_id)
    if not eid:
        return None
    return serialize_event(await db.events.find_one({"_id": eid}))


async def get_all_events(db, skip: int = 0, limit: int = 100, status: Optional[str] = None, is_public: Optional[bool] = None, visible_group_ids: Optional[List[str]] = None) -> tuple[List[Dict], int]:
    status = None if status in (None, "", "all") else status
    query: Dict = {}
    if is_public is True and visible_group_ids:
        query["$or"] = [{"isPublic": True}, {"groupId": {"$in": visible_group_ids}}]
    elif is_public is not None:
        query["isPublic"] = is_public
    docs = await db.events.find(query).sort([("startDate", 1), ("startTime", 1)]).to_list(length=None)
    events = [serialize_event(e) for e in docs]
    if status:
        events = [e for e in events if e["status"] == status]
    return events[skip: skip + limit], len(events)


async def update_event(db, event_id: str, event_data: EventUpdate) -> Optional[Dict]:
    eid = clean_id(event_id)
    existing = await db.events.find_one({"_id": eid}) if eid else None
    if not existing:
        return None
    raw = event_data.model_dump(exclude_unset=True)
    update_dict = {k: v for k, v in raw.items() if v is not None}
    unset: Dict[str, str] = {}
    if "groupId" in raw:
        gid = await _validate_group(db, raw.get("groupId"))
        if gid:
            update_dict["groupId"] = gid
        else:
            update_dict.pop("groupId", None)
            unset["groupId"] = ""
    if "capacity" in raw and raw["capacity"] is None:
        unset["capacity"] = ""
    coerce_date_fields_to_datetime(update_dict, ("startDate", "endDate"))
    _validate_dates({"startDate": update_dict.get("startDate", existing.get("startDate")), "endDate": update_dict.get("endDate", existing.get("endDate"))})
    if "status" in update_dict and update_dict["status"] != "cancelled":
        update_dict["status"] = "upcoming"
    update_dict["updatedAt"] = get_current_timestamp()
    ops: Dict = {"$set": update_dict}
    if unset:
        ops["$unset"] = unset
    await db.events.update_one({"_id": eid}, ops)
    return await get_event_by_id(db, eid)


async def delete_event(db, event_id: str) -> bool:
    eid = clean_id(event_id)
    if not eid:
        return False
    result = await db.events.delete_one({"_id": eid})
    if result.deleted_count:
        await db.attendance_records.delete_many({"eventId": eid})
    return result.deleted_count > 0


async def _sync_count(db, eid: str) -> None:
    fresh = await db.events.find_one({"_id": eid})
    if fresh:
        await db.events.update_one({"_id": eid}, {"$set": {"attendeeCount": len(fresh.get("attendeeIds") or [])}})


async def rsvp_to_event(db, event_id: str, person_id: str) -> Dict:
    eid = clean_id(event_id)
    event = await db.events.find_one({"_id": eid}) if eid else None
    if not event:
        raise LookupError("Event not found")
    current = serialize_event(event)
    if current["status"] in ("completed", "cancelled"):
        raise ValueError("RSVP is closed for this event")
    attendees = list(event.get("attendeeIds") or [])
    if person_id in attendees:
        return current
    capacity = event.get("capacity")
    if capacity and len(attendees) >= capacity:
        raise ValueError("This event is full")
    await db.events.update_one(
        {"_id": eid, "attendeeIds": {"$ne": person_id}},
        {"$addToSet": {"attendeeIds": person_id}, "$set": {"updatedAt": get_current_timestamp()}},
    )
    await _sync_count(db, eid)
    return await get_event_by_id(db, eid)


async def cancel_rsvp(db, event_id: str, person_id: str) -> Optional[Dict]:
    eid = clean_id(event_id)
    event = await db.events.find_one({"_id": eid}) if eid else None
    if not event:
        return None
    if person_id in (event.get("attendeeIds") or []):
        await db.events.update_one({"_id": eid}, {"$pull": {"attendeeIds": person_id}, "$set": {"updatedAt": get_current_timestamp()}})
        await _sync_count(db, eid)
    return await get_event_by_id(db, eid)
