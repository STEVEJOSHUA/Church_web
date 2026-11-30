from typing import Dict, List

from services.event_service import get_all_events, serialize_event
from utils.time_utils import (
    days_until_next_annual_occurrence,
    ist_calendar_month_start_utc_naive,
    ist_today,
    storage_calendar_date,
)


def _person_celebration_entry(person: Dict, event_type: str, event_date, days_until: int) -> Dict:
    return {
        "id": person["_id"],
        "firstName": person.get("firstName", ""),
        "lastName": person.get("lastName", ""),
        "eventType": event_type,
        "eventDate": event_date.isoformat(),
        "daysUntil": days_until,
        "avatar": person.get("avatar"),
    }


def _upcoming_celebrations(people: List[Dict], window_days: int = 30) -> Dict[str, List[Dict]]:
    today = ist_today()
    birthdays: List[Dict] = []
    weddings: List[Dict] = []
    seen_wedding_keys = set()
    for person in people:
        birth = storage_calendar_date(person.get("birthDate"))
        if birth:
            days = days_until_next_annual_occurrence(birth, today)
            if 0 <= days <= window_days:
                birthdays.append(_person_celebration_entry(person, "birthday", birth, days))
        if (person.get("maritalStatus") or "").strip().lower() == "married":
            wedding = storage_calendar_date(person.get("weddingDate"))
            if wedding:
                dedupe_key = (str(person.get("householdId") or person["_id"]), wedding.isoformat())
                if dedupe_key in seen_wedding_keys:
                    continue
                days = days_until_next_annual_occurrence(wedding, today)
                if 0 <= days <= window_days:
                    seen_wedding_keys.add(dedupe_key)
                    weddings.append(_person_celebration_entry(person, "wedding", wedding, days))
    birthdays.sort(key=lambda x: x["daysUntil"])
    weddings.sort(key=lambda x: x["daysUntil"])
    return {"upcomingBirthdays": birthdays[:20], "upcomingWeddings": weddings[:20]}


async def get_admin_dashboard_stats(db) -> Dict:
    people = await db.people.find({"isActive": True}).to_list(length=None)
    total_families = await db.households.count_documents({})
    total_groups = await db.groups.count_documents({})
    events = [serialize_event(e) for e in await db.events.find({}).to_list(length=None)]
    upcoming_events = sum(1 for e in events if e["status"] in ("upcoming", "ongoing"))
    pending_tasks = await db.tasks.count_documents({"status": {"$in": ["open", "in-progress"]}})
    pending_blessings = await db.blessing_requests.count_documents({"status": "pending"})
    attendance_records = await db.attendance_records.find({}).to_list(length=None)
    unique_events = len({r.get("eventId") for r in attendance_records})
    average_attendance = len(attendance_records) / unique_events if unique_events else 0
    month_start = ist_calendar_month_start_utc_naive()
    new_members = sum(1 for p in people if p.get("joinDate") and p["joinDate"] >= month_start)
    return {
        "totalMembers": len(people),
        "totalFamilies": total_families,
        "totalGroups": total_groups,
        "upcomingEvents": upcoming_events,
        "pendingTasks": pending_tasks,
        "pendingBlessings": pending_blessings,
        "averageAttendance": round(average_attendance, 2),
        "newMembersThisMonth": new_members,
        **_upcoming_celebrations(people),
    }


async def get_user_dashboard_stats(db, person_id: str) -> Dict:
    from services.announcement_service import get_all_announcements
    from services.blessing_service import get_all_blessings
    from services.person_service import get_people_by_household, get_person_by_id
    from services.task_service import get_all_tasks

    person = await get_person_by_id(db, person_id)
    if not person:
        return {"householdMembers": 0, "myGroups": 0, "upcomingEvents": 0, "myTasks": 0, "myBlessingRequests": 0, "recentAnnouncements": []}
    household_id = person.get("householdId")
    household_members = len(await get_people_by_household(db, household_id)) if household_id else 1
    group_ids = person.get("groups") or []
    events, _ = await get_all_events(db, limit=10000, is_public=True, visible_group_ids=group_ids)
    upcoming = [e for e in events if e["status"] in ("upcoming", "ongoing")]
    my_tasks = await get_all_tasks(db, limit=10000, person_id=person_id, group_ids=group_ids)
    my_blessings = await get_all_blessings(db, limit=10000, person_id=person_id)
    return {
        "householdMembers": household_members,
        "myGroups": len(group_ids),
        "upcomingEvents": len(upcoming),
        "myTasks": len([t for t in my_tasks if t.get("status") in ("open", "in-progress")]),
        "myBlessingRequests": len([b for b in my_blessings if b.get("status") == "pending"]),
        "recentAnnouncements": await get_all_announcements(db, limit=5),
    }
