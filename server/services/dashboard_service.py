from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import Dict
from bson.errors import InvalidId
from utils.time_utils import ist_today, storage_calendar_date, ist_calendar_month_start_utc_naive
from services.event_service import refresh_event_statuses

async def get_admin_dashboard_stats(db: AsyncIOMotorDatabase) -> Dict:
    await refresh_event_statuses(db)
    total_members = await db.people.count_documents({"isActive": True})
    total_families = await db.households.count_documents({})
    total_groups = await db.groups.count_documents({})
    
    today_ist = ist_today()
    upcoming_candidates = await db.events.find({"status": "upcoming"}).to_list(length=5000)
    upcoming_events = sum(
        1
        for e in upcoming_candidates
        if (sd := storage_calendar_date(e.get("startDate"))) is not None and sd >= today_ist
    )
    
    pending_tasks = await db.tasks.count_documents({
        "status": {"$in": ["open", "in-progress"]}
    })
    
    pending_blessings = await db.blessing_requests.count_documents({
        "status": "pending"
    })
    
    attendance_records = await db.attendance_records.find({}).to_list(length=1000)
    total_attendance = len(attendance_records)
    unique_events = len(set(str(r.get("eventId")) for r in attendance_records))
    average_attendance = total_attendance / unique_events if unique_events > 0 else 0
    
    month_start = ist_calendar_month_start_utc_naive()
    new_members = await db.people.count_documents({
        "joinDate": {"$gte": month_start},
        "isActive": True
    })
    
    return {
        "totalMembers": total_members,
        "totalFamilies": total_families,
        "totalGroups": total_groups,
        "upcomingEvents": upcoming_events,
        "pendingTasks": pending_tasks,
        "pendingBlessings": pending_blessings,
        "averageAttendance": round(average_attendance, 2),
        "newMembersThisMonth": new_members
    }

async def get_user_dashboard_stats(db: AsyncIOMotorDatabase, person_id: str) -> Dict:
    from bson import ObjectId
    from services.person_service import get_person_by_id, get_people_by_household
    from services.event_service import get_all_events
    from services.task_service import get_all_tasks
    from services.blessing_service import get_all_blessings
    from services.announcement_service import get_all_announcements
    
    person = await get_person_by_id(db, person_id)
    if not person:
        return {
            "householdMembers": 0,
            "myGroups": 0,
            "upcomingEvents": 0,
            "myTasks": 0,
            "myBlessingRequests": 0,
            "recentAnnouncements": [],
        }
    
    household_id = person.get("householdId")
    if household_id:
        try:
            ObjectId(household_id)
            household_members = len(await get_people_by_household(db, household_id))
        except (ValueError, TypeError, InvalidId):
            household_members = 1
    else:
        household_members = 1
    
    try:
        my_groups = await db.groups.count_documents({"memberIds": ObjectId(person_id)})
    except Exception:
        my_groups = 0
    
    all_events, _ = await get_all_events(db, is_public=True)
    today_ist = ist_today()
    upcoming_events = [
        e
        for e in all_events
        if e.get("status") == "upcoming"
        and (sd := storage_calendar_date(e.get("startDate"))) is not None
        and sd >= today_ist
    ][:5]
    
    my_tasks = await get_all_tasks(db, person_id=person_id)
    my_tasks_count = len([t for t in my_tasks if t.get("status") in ["open", "in-progress"]])
    
    my_blessings = await get_all_blessings(db, person_id=person_id)
    my_blessings_count = len([b for b in my_blessings if b.get("status") == "pending"])
    
    recent_announcements = await get_all_announcements(db, limit=5)
    
    return {
        "householdMembers": household_members,
        "myGroups": my_groups,
        "upcomingEvents": len(upcoming_events),
        "myTasks": my_tasks_count,
        "myBlessingRequests": my_blessings_count,
        "recentAnnouncements": recent_announcements
    }

