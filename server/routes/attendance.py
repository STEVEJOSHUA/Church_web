from fastapi import APIRouter, Depends, HTTPException

from schemas.attendance import AttendanceRecordCreate
from services.attendance_service import create_attendance_records, get_attendance_by_person, get_event_attendance_summary, remove_attendance_record
from utils.dependencies import current_user_has_permission, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


@router.get("/events/{event_id}", response_model=dict)
async def get_event_attendance(event_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("attendance:read", "attendance:write"))):
    summary = await get_event_attendance_summary(db, event_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Event not found")
    return prepare_response(summary, "Attendance retrieved successfully")


@router.get("/person/{person_id}", response_model=dict)
async def get_person_attendance(person_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    can_read_all = current_user.get("admin") or current_user_has_permission(current_user, "attendance:read")
    if not can_read_all and person_id != current_user.get("personId"):
        raise HTTPException(status_code=403, detail="Access denied")
    return prepare_response(await get_attendance_by_person(db, person_id), "Attendance records retrieved successfully")


@router.post("/events/{event_id}", response_model=dict)
async def mark_attendance(event_id: str, attendance_data: AttendanceRecordCreate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("attendance:write"))):
    attendance_data.eventId = event_id
    try:
        result = await create_attendance_records(db, attendance_data, current_user["_id"])
    except LookupError:
        raise HTTPException(status_code=404, detail="Event not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    created, skipped = len(result["created"]), len(result["skipped"])
    message = f"Checked in {created} {'person' if created == 1 else 'people'}" + (f"; {skipped} already checked in" if skipped else "")
    return prepare_response(result["created"], message)


@router.delete("/events/{event_id}/person/{person_id}", response_model=dict)
async def unmark_attendance(event_id: str, person_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("attendance:write"))):
    if not await remove_attendance_record(db, event_id, person_id):
        raise HTTPException(status_code=404, detail="Attendance record not found")
    return prepare_response({"eventId": event_id, "personId": person_id}, "Check-in removed")
