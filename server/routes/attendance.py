from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.attendance import AttendanceRecordCreate
from services.attendance_service import (
    create_attendance_records, get_attendance_by_event,
    get_attendance_by_person, get_event_attendance_summary
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response

router = APIRouter()

@router.get("/events/{event_id}", response_model=dict)
async def get_event_attendance(
    event_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    summary = await get_event_attendance_summary(db, event_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Event not found")
    
    return prepare_response(summary, "Attendance retrieved successfully")

@router.get("/person/{person_id}", response_model=dict)
async def get_person_attendance(
    person_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user_person_id = current_user.get("personId")
    
    if not current_user.get("admin") and person_id != user_person_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    records = await get_attendance_by_person(db, person_id)
    return prepare_response(records, "Attendance records retrieved successfully")

@router.post("/events/{event_id}", response_model=dict)
async def mark_attendance(
    event_id: str,
    attendance_data: AttendanceRecordCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    attendance_data.eventId = event_id
    records = await create_attendance_records(db, attendance_data)
    return prepare_response(records, "Attendance marked successfully")

