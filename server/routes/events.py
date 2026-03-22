from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.event import EventCreate, EventUpdate, RSVPRequest
from services.event_service import (
    create_event, get_event_by_id, get_all_events, update_event,
    delete_event, rsvp_to_event, cancel_rsvp
)
from services.person_service import get_person_by_id
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response, prepare_paginated_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    status: Optional[str] = Query(None),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    is_public = None if current_user.get("admin") else True
    
    events, total = await get_all_events(db, skip=skip, limit=limit, status=status, is_public=is_public)
    return prepare_paginated_response(events, total, skip, limit, "Events retrieved successfully")

@router.get("/{event_id}", response_model=dict)
async def get_event(
    event_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    event = await get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    if not current_user.get("admin") and not event.get("isPublic"):
        person_id = current_user.get("personId")
        if person_id:
            person = await get_person_by_id(db, person_id)
            if person:
                event_group_id = str(event.get("groupId")) if event.get("groupId") else None
                person_groups = [str(gid) for gid in person.get("groups", [])]
                if not event_group_id or event_group_id not in person_groups:
                    raise HTTPException(status_code=403, detail="Access denied")
    
    return prepare_response(event, "Event retrieved successfully")

@router.post("", response_model=dict)
async def create_event_endpoint(
    event_data: EventCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    pid = current_user.get("personId")
    if not pid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrator must be linked to a person to create events",
        )
    event = await create_event(db, event_data, pid)
    return prepare_response(event, "Event created successfully")

@router.put("/{event_id}", response_model=dict)
async def update_event_endpoint(
    event_id: str,
    event_data: EventUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    event = await update_event(db, event_id, event_data)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    return prepare_response(event, "Event updated successfully")

@router.delete("/{event_id}", response_model=dict)
async def delete_event_endpoint(
    event_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_event(db, event_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Event not found")
    
    return prepare_response({"id": event_id}, "Event deleted successfully")

@router.post("/{event_id}/rsvp", response_model=dict)
async def rsvp_event(
    event_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    person_id = current_user.get("personId")
    event = await rsvp_to_event(db, event_id, person_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    return prepare_response(event, "RSVP successful")

@router.delete("/{event_id}/rsvp", response_model=dict)
async def cancel_rsvp_endpoint(
    event_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    person_id = current_user.get("personId")
    if not person_id:
        raise HTTPException(status_code=400, detail="Person ID not found for user")
    event = await cancel_rsvp(db, event_id, person_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    return prepare_response(event, "RSVP cancelled successfully")

