import asyncio
from datetime import datetime, timedelta
import os
from typing import Optional

from config.database import connect_to_database, new_id
from config.security import get_password_hash
from config.settings import settings
from services.group_service import refresh_people_groups
from scripts.demo_data import (
    announcements_data,
    attendance_data,
    blessings_data,
    events_data,
    groups_data,
    households_data,
    people_data,
    tasks_data,
)

ADMIN_EMAIL = settings.BOOTSTRAP_ADMIN_EMAIL or "admin@example.com"
ADMIN_PASSWORD = settings.BOOTSTRAP_ADMIN_PASSWORD or ""
ADMIN_MOBILE = settings.BOOTSTRAP_ADMIN_MOBILE or "9000000000"
MEMBER_MOBILE = "9000000001"
MEMBER_PASSWORD = os.getenv("SEED_MEMBER_PASSWORD", "Member@1234")
MEMBER_PERSON_SLUG = "p-002"
VOLUNTEER_MOBILE = "9000000002"
VOLUNTEER_PASSWORD = os.getenv("SEED_VOLUNTEER_PASSWORD", "Volunteer@1234")
VOLUNTEER_PERSON_SLUG = "p-013"
VOLUNTEER_PERMISSIONS = [
    "attendance:read",
    "attendance:write",
    "people:read",
    "events:read",
]

COLLECTIONS = [
    "users",
    "people",
    "households",
    "groups",
    "events",
    "attendance_records",
    "announcements",
    "tasks",
    "blessing_requests",
    "settings",
    "areas",
]

HOUSEHOLD_WEDDINGS = {
    "hh-001": datetime(2000, 6, 10),
    "hh-002": datetime(1992, 9, 5),
    "hh-003": datetime(1996, 4, 18),
    "hh-004": datetime(1988, 8, 22),
    "hh-005": datetime(2004, 11, 20),
    "hh-006": datetime(1995, 5, 14),
    "hh-007": datetime(2002, 3, 9),
    "hh-008": datetime(1986, 10, 3),
    "hh-009": datetime(2001, 7, 16),
    "hh-010": datetime(1993, 12, 11),
}

PERSON_WEDDINGS = {
    "p-018": datetime(2018, 5, 12),
    "p-019": datetime(2018, 5, 12),
    "p-038": datetime(2016, 8, 20),
}


def utcnow():
    return datetime.utcnow()


def digits(value: str) -> str:
    return "".join(ch for ch in str(value) if ch.isdigit())


def parse_date(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%d")


def wedding_date_for(person: dict):
    if person.get("maritalStatus") != "married":
        return None
    if person["id"] in PERSON_WEDDINGS:
        return PERSON_WEDDINGS[person["id"]]
    hid = person.get("householdId")
    if hid in HOUSEHOLD_WEDDINGS:
        return HOUSEHOLD_WEDDINGS[hid]
    birth = parse_date(person["birthDate"])
    return datetime(birth.year + 25, min(birth.month, 12), min(birth.day, 28))


def date_shift() -> timedelta:
    min_event = min(parse_date(event["startDate"]) for event in events_data)
    target = utcnow().replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=3)
    return target - min_event


def shift_date(value: str, shift: timedelta) -> datetime:
    return parse_date(value) + shift


def shift_iso(value: str, shift: timedelta) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    return parsed + shift


def portal_user(
    *,
    mobile: str,
    password: str,
    first: str,
    last: str,
    person_id: str,
    admin: bool = False,
    volunteer: bool = False,
    permissions=None,
    email: Optional[str] = None,
):
    doc = {
        "_id": new_id(),
        "mobile": mobile,
        "mobileNormalized": digits(mobile),
        "passwordHash": get_password_hash(password),
        "admin": admin,
        "volunteer": volunteer and not admin,
        "permissions": [] if admin else (permissions or []),
        "firstName": first,
        "lastName": last,
        "displayName": f"{first} {last}".strip(),
        "personId": person_id,
        "isActive": True,
        "lastLogin": None,
        "createdAt": utcnow(),
        "updatedAt": utcnow(),
    }
    if email:
        doc["emailNormalized"] = email.strip().lower()
    return doc


async def seed_data():
    if len(ADMIN_PASSWORD) < 8:
        raise SystemExit("Set BOOTSTRAP_ADMIN_PASSWORD (8+ characters) in .env before seeding")
    db = await connect_to_database()
    print(f"Connected to DynamoDB tables with prefix '{settings.DYNAMODB_TABLE_PREFIX}'")

    for name in COLLECTIONS:
        await db[name].delete_many({})
    print("Cleared existing collections")

    shift = date_shift()
    now = utcnow()

    area_north = new_id()
    area_south = new_id()
    area_central = new_id()
    areas = [area_north, area_south, area_central]
    await db.areas.insert_many(
        [
            {"_id": area_north, "name": "North", "isActive": True, "createdAt": now, "updatedAt": now},
            {"_id": area_south, "name": "South", "isActive": True, "createdAt": now, "updatedAt": now},
            {"_id": area_central, "name": "Central", "isActive": True, "createdAt": now, "updatedAt": now},
        ]
    )

    person_oids = {person["id"]: new_id() for person in people_data}
    admin_oid = new_id()
    household_oids = {household["id"]: new_id() for household in households_data}
    group_oids = {group["id"]: new_id() for group in groups_data}
    event_oids = {event["id"]: new_id() for event in events_data}

    household_index = {household["id"]: idx for idx, household in enumerate(households_data)}

    people_docs = []
    for person in people_data:
        phone_digits = digits(person["phone"])
        hid = person.get("householdId")
        area_id = areas[household_index.get(hid, 0) % 3] if hid else area_central
        group_ids = [group_oids[gid] for gid in person.get("groups", []) if gid in group_oids]
        doc = {
            "_id": person_oids[person["id"]],
            "firstName": person["firstName"],
            "lastName": person["lastName"],
            "middleName": person.get("middleName"),
            "nickName": person.get("nickName"),
            "email": person["email"],
            "phone": phone_digits,
            "mobilePhone": phone_digits,
            "birthDate": parse_date(person["birthDate"]),
            "gender": person["gender"],
            "maritalStatus": person["maritalStatus"],
            "householdId": household_oids[hid] if hid else None,
            "role": person["role"],
            "groups": group_ids,
            "areaId": area_id,
            "avatar": None,
            "address": person["address"],
            "joinDate": parse_date(person["joinDate"]),
            "isActive": person.get("isActive", True),
            "notes": person.get("notes"),
            "createdAt": now,
            "updatedAt": now,
        }
        wedding = wedding_date_for(person)
        if wedding:
            doc["weddingDate"] = wedding
        people_docs.append(doc)

    general_oid = group_oids.get("general")
    admin_groups = [general_oid] if general_oid else []
    people_docs.append(
        {
            "_id": admin_oid,
            "firstName": "Sreeram",
            "lastName": "Sreedeepak",
            "middleName": None,
            "nickName": None,
            "email": ADMIN_EMAIL,
            "phone": ADMIN_MOBILE,
            "mobilePhone": ADMIN_MOBILE,
            "birthDate": datetime(2003, 1, 13),
            "gender": "male",
            "maritalStatus": "single",
            "householdId": None,
            "role": "head",
            "groups": admin_groups,
            "areaId": area_central,
            "avatar": None,
            "address": {
                "street": "100 Church Street",
                "city": "Springfield",
                "state": "IL",
                "zip": "62701",
            },
            "joinDate": datetime(2020, 1, 1),
            "isActive": True,
            "notes": "Church administrator.",
            "createdAt": now,
            "updatedAt": now,
        }
    )
    await db.people.insert_many(people_docs)

    household_docs = []
    for household in households_data:
        member_oids = [person_oids[mid] for mid in household["memberIds"]]
        spouse_oid = None
        for mid in household["memberIds"]:
            src = next(p for p in people_data if p["id"] == mid)
            if src["role"] == "spouse":
                spouse_oid = person_oids[mid]
                break
        household_docs.append(
            {
                "_id": household_oids[household["id"]],
                "name": household["name"],
                "address": household["address"],
                "phone": digits(household["phone"]),
                "email": household["email"],
                "headOfHousehold": person_oids[household["headOfHousehold"]],
                "femaleHeadOfHousehold": spouse_oid,
                "memberIds": member_oids,
                "createdAt": parse_date(household["createdAt"]),
                "updatedAt": now,
            }
        )
    await db.households.insert_many(household_docs)

    group_members: dict[str, list] = {group["id"]: [] for group in groups_data}
    for person in people_data:
        oid = person_oids[person["id"]]
        for gid in person.get("groups", []):
            if gid in group_members:
                group_members[gid].append(oid)
    if "general" in group_members:
        group_members["general"].append(admin_oid)

    group_docs = []
    for group in groups_data:
        members = group_members[group["id"]]
        leader = person_oids[group["leaderId"]] if group.get("leaderId") else None
        group_docs.append(
            {
                "_id": group_oids[group["id"]],
                "name": group["name"],
                "description": group["description"],
                "category": group["category"],
                "leaderId": leader,
                "memberIds": members,
                "memberCount": len(members),
                "trackAttendance": group.get("trackAttendance", True),
                "tags": group.get("tags", []),
                "photo": None,
                "createdAt": parse_date(group["createdAt"]),
                "updatedAt": now,
            }
        )
    await db.groups.insert_many(group_docs)

    event_docs = []
    for event in events_data:
        start = shift_date(event["startDate"], shift)
        end = shift_date(event["endDate"], shift)
        event_docs.append(
            {
                "_id": event_oids[event["id"]],
                "title": event["title"],
                "description": event["description"],
                "startDate": start,
                "endDate": end,
                "startTime": event["startTime"],
                "endTime": event["endTime"],
                "location": event["location"],
                "category": event["category"],
                "capacity": event.get("capacity"),
                "isPublic": event.get("isPublic", True),
                "requiresRSVP": event.get("requiresRSVP", False),
                "status": "upcoming",
                "groupId": group_oids[event["groupId"]] if event.get("groupId") else None,
                "createdBy": person_oids[event["createdBy"]],
                "attendeeIds": [],
                "attendeeCount": 0,
                "createdAt": now,
                "updatedAt": now,
            }
        )
    await db.events.insert_many(event_docs)

    task_docs = []
    for task in tasks_data:
        assigned = (
            person_oids[task["assignedToId"]]
            if task["assignedToType"] == "person"
            else group_oids[task["assignedToId"]]
        )
        task_docs.append(
            {
                "title": task["title"],
                "description": task["description"],
                "status": task["status"],
                "priority": task["priority"],
                "assignedToId": assigned,
                "assignedToType": task["assignedToType"],
                "dueDate": shift_date(task["dueDate"], shift),
                "createdBy": person_oids[task["createdBy"]],
                "createdAt": shift_date(task["createdAt"], shift),
                "updatedAt": now,
            }
        )
    await db.tasks.insert_many(task_docs)

    announcement_docs = []
    for announcement in announcements_data:
        doc = {
            "title": announcement["title"],
            "message": announcement["message"],
            "priority": announcement["priority"],
            "isActive": True,
            "createdBy": person_oids[announcement["createdBy"]],
            "createdAt": shift_date(announcement["createdAt"], shift),
        }
        if announcement.get("expiresAt"):
            doc["expiresAt"] = shift_date(announcement["expiresAt"], shift)
        announcement_docs.append(doc)
    await db.announcements.insert_many(announcement_docs)

    blessing_docs = []
    for blessing in blessings_data:
        doc = {
            "personId": person_oids[blessing["personId"]],
            "requestMessage": blessing["requestMessage"],
            "status": blessing["status"],
            "createdAt": shift_date(blessing["createdAt"], shift),
            "updatedAt": now,
        }
        if blessing.get("adminReply"):
            doc["adminReply"] = blessing["adminReply"]
        if blessing.get("repliedBy"):
            doc["repliedBy"] = person_oids[blessing["repliedBy"]]
        if blessing.get("repliedAt"):
            doc["repliedAt"] = shift_date(blessing["repliedAt"], shift)
        blessing_docs.append(doc)
    await db.blessing_requests.insert_many(blessing_docs)

    attendance_docs = []
    for attendance in attendance_data:
        doc = {
            "personId": person_oids[attendance["personId"]],
            "eventId": event_oids[attendance["eventId"]],
            "checkInTime": shift_iso(attendance["checkInTime"], shift),
            "createdAt": shift_date(attendance["createdAt"], shift),
        }
        if attendance.get("checkOutTime"):
            doc["checkOutTime"] = shift_iso(attendance["checkOutTime"], shift)
        attendance_docs.append(doc)
    await db.attendance_records.insert_many(attendance_docs)

    member_src = next(p for p in people_data if p["id"] == MEMBER_PERSON_SLUG)
    volunteer_src = next(p for p in people_data if p["id"] == VOLUNTEER_PERSON_SLUG)
    await db.users.insert_many(
        [
            portal_user(
                mobile=ADMIN_MOBILE,
                password=ADMIN_PASSWORD,
                first="Sreeram",
                last="Sreedeepak",
                person_id=admin_oid,
                admin=True,
                email=ADMIN_EMAIL,
            ),
            portal_user(
                mobile=MEMBER_MOBILE,
                password=MEMBER_PASSWORD,
                first=member_src["firstName"],
                last=member_src["lastName"],
                person_id=person_oids[MEMBER_PERSON_SLUG],
                email=member_src["email"],
            ),
            portal_user(
                mobile=VOLUNTEER_MOBILE,
                password=VOLUNTEER_PASSWORD,
                first=volunteer_src["firstName"],
                last=volunteer_src["lastName"],
                person_id=person_oids[VOLUNTEER_PERSON_SLUG],
                volunteer=True,
                permissions=VOLUNTEER_PERMISSIONS,
                email=volunteer_src["email"],
            ),
        ]
    )

    await db.settings.insert_one(
        {
            "_id": "church",
            "churchName": "Grace Community Church",
            "contactEmail": ADMIN_EMAIL,
            "phone": "2175550100",
            "address": "100 Church Street, Springfield, IL 62701",
            "serviceTimes": [
                {
                    "name": "Sunday Morning Service",
                    "day": "Sunday",
                    "startTime": "10:00",
                    "endTime": "12:00",
                },
                {
                    "name": "Wednesday Prayer Meeting",
                    "day": "Wednesday",
                    "startTime": "19:00",
                    "endTime": "20:30",
                },
            ],
            "updatedAt": now,
        }
    )

    for person in await db.people.find({}).to_list(length=None):
        await db.people.update_one(
            {"_id": person["_id"]},
            {"$set": {
                "emailNormalized": (person.get("email") or "").strip().lower(),
                "phoneDigits": " ".join(digits(person.get(k) or "") for k in ("phone", "mobilePhone")).strip(),
            }},
        )
    await refresh_people_groups(db, [p["_id"] for p in await db.people.find({}).to_list(length=None)])
    for user in await db.users.find({}).to_list(length=None):
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"tokenVersion": 0}})

    print("Seed complete")
    print(f"  people={await db.people.count_documents({})}")
    print(f"  users={await db.users.count_documents({})}")
    print(f"  households={await db.households.count_documents({})}")
    print(f"  groups={await db.groups.count_documents({})}")
    print(f"  events={await db.events.count_documents({})}")
    print(f"  areas={await db.areas.count_documents({})}")
    print(f"Admin: {ADMIN_MOBILE} or {ADMIN_EMAIL} (password from BOOTSTRAP_ADMIN_PASSWORD)")
    print(f"Member: {MEMBER_MOBILE} / {MEMBER_PASSWORD}")
    print(f"Volunteer: {VOLUNTEER_MOBILE} / {VOLUNTEER_PASSWORD}")


if __name__ == "__main__":
    asyncio.run(seed_data())
