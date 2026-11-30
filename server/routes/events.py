from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from schemas.event import EventCreate, EventUpdate
from services.event_service import cancel_rsvp, create_event, delete_event, get_all_events, get_event_by_id, rsvp_to_event, update_event
from services.notification_service import group_member_person_ids, notify_safely
from services.person_service import get_person_by_id
from utils.dependencies import current_user_has_permission, display_name, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_paginated_response, prepare_response

router = APIRouter()


def _can_read_all(user: dict) -> bool:
    return bool(
        user.get("admin")
        or current_user_has_permission(user, "events:read")
        or current_user_has_permission(user, "attendance:read")
        or current_user_has_permission(user, "attendance:write")
    )


async def _member_groups(db, current_user: dict) -> list:
    person = await get_person_by_id(db, current_user.get("personId"))
    return person.get("groups", []) if person else []


async def _assert_can_view(db, current_user: dict, event: dict) -> None:
    if _can_read_all(current_user) or event.get("isPublic"):
        return
    if not event.get("groupId") or event["groupId"] not in await _member_groups(db, current_user):
        raise HTTPException(status_code=403, detail="Access denied")


@router.get("", response_model=dict)
async def list_events(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=5000), status: Optional[str] = Query(None), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if _can_read_all(current_user):
        events, total = await get_all_events(db, skip=skip, limit=limit, status=status)
    else:
        events, total = await get_all_events(db, skip=skip, limit=limit, status=status, is_public=True, visible_group_ids=await _member_groups(db, current_user))
    return prepare_paginated_response(events, total, skip, limit, "Events retrieved successfully")


@router.get("/{event_id}", response_model=dict)
async def get_event(event_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = await get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    await _assert_can_view(db, current_user, event)
    return prepare_response(event, "Event retrieved successfully")


@router.post("", response_model=dict)
async def create_event_endpoint(event_data: EventCreate, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("events:write"))):
    try:
        event = await create_event(db, event_data, current_user.get("personId"), current_user["_id"], display_name(current_user))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if event.get("isPublic"):
        audience = {"all": True, "exclude_user_id": current_user["_id"]}
    else:
        audience = {"person_ids": await group_member_person_ids(db, event.get("groupId")), "roles": ["admin"], "exclude_user_id": current_user["_id"]}
    when = event["startDate"].strftime("%d %b %Y") if hasattr(event.get("startDate"), "strftime") else ""
    background.add_task(notify_safely, db, audience, f"New event: {event['title']}", f"{when} {event.get('startTime', '')}".strip(), "events", f"event-{event['id']}")
    return prepare_response(event, "Event created successfully")


@router.put("/{event_id}", response_model=dict)
async def update_event_endpoint(event_id: str, event_data: EventUpdate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("events:write"))):
    try:
        event = await update_event(db, event_id, event_data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return prepare_response(event, "Event updated successfully")


@router.delete("/{event_id}", response_model=dict)
async def delete_event_endpoint(event_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("events:write"))):
    if not await delete_event(db, event_id):
        raise HTTPException(status_code=404, detail="Event not found")
    return prepare_response({"id": event_id}, "Event deleted successfully")


@router.post("/{event_id}/rsvp", response_model=dict)
async def rsvp_event(event_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person_id = current_user.get("personId")
    if not person_id:
        raise HTTPException(status_code=400, detail="Your account is not linked to a member record")
    event = await get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    await _assert_can_view(db, current_user, event)
    try:
        event = await rsvp_to_event(db, event_id, person_id)
    except LookupError:
        raise HTTPException(status_code=404, detail="Event not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(event, "RSVP successful")


@router.delete("/{event_id}/rsvp", response_model=dict)
async def cancel_rsvp_endpoint(event_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person_id = current_user.get("personId")
    if not person_id:
        raise HTTPException(status_code=400, detail="Your account is not linked to a member record")
    event = await cancel_rsvp(db, event_id, person_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return prepare_response(event, "RSVP cancelled successfully")
