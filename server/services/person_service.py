from typing import Any, Dict, List, Optional

from schemas.person import PersonBase, PersonUpdate
from utils.helpers import clean_id, coerce_date_fields_to_datetime, escape_regex, get_current_timestamp

DATE_FIELDS = ("birthDate", "joinDate", "weddingDate")


def missing_details(person: Dict) -> List[str]:
    """Details that were not known when the person was added (bulk import), for the admin to fill in later."""
    missing = []
    if not (person.get("lastName") or "").strip():
        missing.append("lastName")
    if not person.get("birthDate"):
        missing.append("birthDate")
    if person.get("maritalStatus") == "married" and not person.get("weddingDate"):
        missing.append("weddingDate")
    if person.get("familyLabel") and not person.get("householdId"):
        missing.append("family")
    return missing


def serialize_person(person: Optional[Dict]) -> Optional[Dict]:
    if not person:
        return None
    out = dict(person)
    out["id"] = str(out["_id"])
    for key in ("householdId", "originHouseholdId", "areaId"):
        out[key] = clean_id(out.get(key))
    out["groups"] = [str(g) for g in out.get("groups") or []]
    out["missingDetails"] = missing_details(out)
    return out


def _id_filter(field: str, values: List[str]) -> Optional[Dict]:
    ids = [v for v in (clean_id(x) for x in values) if v and v != "__none__"]
    wants_none = "__none__" in values
    if wants_none and ids:
        return {"$or": [{field: {"$in": ids}}, {field: None}]}
    if wants_none:
        return {field: None}
    if ids:
        return {field: {"$in": ids}}
    return None


def _multi(field: str, values: Optional[List[str]], single: Optional[str]) -> Optional[Dict]:
    if values:
        return {field: values[0]} if len(values) == 1 else {field: {"$in": values}}
    if single:
        return {field: single}
    return None


def search_clause(term: str) -> Dict:
    pattern = escape_regex(term)
    digits = "".join(ch for ch in term if ch.isdigit())
    clauses: List[Dict] = [
        {f: {"$regex": pattern, "$options": "i"}}
        for f in ("firstName", "lastName", "nickName", "email", "phone", "mobilePhone", "memberId")
    ]
    parts = term.split()
    if len(parts) >= 2:
        clauses.append(
            {"$and": [
                {"firstName": {"$regex": escape_regex(parts[0]), "$options": "i"}},
                {"lastName": {"$regex": escape_regex(" ".join(parts[1:])), "$options": "i"}},
            ]}
        )
    if len(digits) >= 3:
        clauses.append({"phoneDigits": {"$regex": digits}})
    return {"$or": clauses}


def build_people_query(filters: Optional[Dict]) -> Dict:
    parts: List[Dict] = []
    f = filters or {}
    if f.get("householdIds"):
        clause = _id_filter("householdId", f["householdIds"])
        if clause:
            parts.append(clause)
    elif f.get("householdId"):
        parts.append({"householdId": clean_id(f["householdId"])})
    if f.get("groupIds"):
        clause = _id_filter("groups", f["groupIds"])
        if clause:
            parts.append(clause)
    elif f.get("groupId"):
        parts.append({"groups": clean_id(f["groupId"])})
    if f.get("areaIds"):
        clause = _id_filter("areaId", f["areaIds"])
        if clause:
            parts.append(clause)
    elif f.get("areaId"):
        parts.append({"areaId": clean_id(f["areaId"])})
    for field, multi_key in (("gender", "genders"), ("maritalStatus", "maritalStatuses"), ("role", "roles")):
        clause = _multi(field, f.get(multi_key), f.get(field))
        if clause:
            parts.append(clause)
    if f.get("isActive") is not None:
        parts.append({"isActive": bool(f["isActive"])})
    term = (f.get("search") or "").strip()
    if term:
        parts.append(search_clause(term))
    if not parts:
        return {}
    return parts[0] if len(parts) == 1 else {"$and": parts}


def _phone_digits(data: Dict[str, Any]) -> str:
    return " ".join(
        "".join(ch for ch in str(data.get(k) or "") if ch.isdigit()) for k in ("phone", "mobilePhone")
    ).strip()


async def email_in_use(db, email: Optional[str], exclude_id: Optional[str] = None) -> bool:
    normalized = (email or "").strip().lower()
    if not normalized:
        return False
    existing = await db.people.find_one({"emailNormalized": normalized})
    return bool(existing and existing["_id"] != exclude_id)


async def create_person(
    db,
    person_data: PersonBase,
    created_by: Optional[str] = None,
    *,
    member_id: Optional[str] = None,
    extra: Optional[Dict[str, Any]] = None,
) -> Dict:
    """Saves a new person. Every person gets a member ID: the one reserved by the caller
    (bulk import reserves a block) or the next free one."""
    from services.group_service import set_person_groups
    from services.member_id_service import reserve_member_ids

    person_dict = person_data.model_dump()
    person_dict.update({k: v for k, v in (extra or {}).items() if v not in (None, "")})
    person_dict["memberId"] = member_id or (await reserve_member_ids(db, 1))[0]
    coerce_date_fields_to_datetime(person_dict, DATE_FIELDS)
    for key in ("householdId", "originHouseholdId", "areaId"):
        person_dict[key] = clean_id(person_dict.get(key))
    group_ids = [g for g in (clean_id(x) for x in person_dict.get("groups") or []) if g]
    person_dict["groups"] = []
    person_dict["emailNormalized"] = (person_dict.get("email") or "").strip().lower()
    person_dict["phoneDigits"] = _phone_digits(person_dict)
    now = get_current_timestamp()
    person_dict["createdAt"] = now
    person_dict["updatedAt"] = now
    if created_by:
        person_dict["createdByUserId"] = created_by
    result = await db.people.insert_one(person_dict)
    if group_ids:
        await set_person_groups(db, result.inserted_id, group_ids)
    return await get_person_by_id(db, result.inserted_id)


async def get_person_by_id(db, person_id: Optional[str]) -> Optional[Dict]:
    pid = clean_id(person_id)
    if not pid:
        return None
    return serialize_person(await db.people.find_one({"_id": pid}))


async def get_people_by_ids(db, person_ids: List[str]) -> List[Dict]:
    ids = [p for p in (clean_id(x) for x in person_ids) if p]
    if not ids:
        return []
    docs = await db.people.find({"_id": {"$in": ids}}).to_list(length=None)
    return [serialize_person(d) for d in docs]


async def get_all_people(db, skip: int = 0, limit: int = 100, filters: Optional[Dict] = None) -> tuple[List[Dict], int]:
    query = build_people_query(filters)
    docs = await db.people.find(query).sort([("firstName", 1), ("lastName", 1)]).to_list(length=None)
    total = len(docs)
    page = docs[skip: skip + limit]
    return [serialize_person(p) for p in page], total


async def get_people_by_household(db, household_id: str) -> List[Dict]:
    people, _ = await get_all_people(db, limit=10000, filters={"householdId": household_id})
    return people


async def get_people_by_group(db, group_id: str) -> List[Dict]:
    people, _ = await get_all_people(db, limit=10000, filters={"groupId": group_id})
    return people


async def update_person(db, person_id: str, person_data: PersonUpdate) -> Optional[Dict]:
    from services.group_service import set_person_groups

    pid = clean_id(person_id)
    existing = await db.people.find_one({"_id": pid}) if pid else None
    if not existing:
        return None
    raw = person_data.model_dump(exclude_unset=True)
    nullable = {"email", "householdId", "originHouseholdId", "areaId", "weddingDate", "baptismCertificate", "avatar", "middleName", "nickName", "mobilePhone", "notes"}
    set_fields: Dict[str, Any] = {}
    unset_fields: Dict[str, str] = {}
    group_ids = None
    for key, value in raw.items():
        if key == "groups":
            if value is not None:
                group_ids = [g for g in (clean_id(x) for x in value) if g]
            continue
        if value is None:
            if key in nullable:
                unset_fields[key] = ""
            continue
        set_fields[key] = value
    for key in ("householdId", "originHouseholdId", "areaId"):
        if key in set_fields:
            cleaned = clean_id(set_fields[key])
            if cleaned:
                set_fields[key] = cleaned
            else:
                set_fields.pop(key)
                unset_fields[key] = ""
    coerce_date_fields_to_datetime(set_fields, DATE_FIELDS)
    marital = set_fields.get("maritalStatus", existing.get("maritalStatus"))
    if marital != "married":
        set_fields.pop("weddingDate", None)
        if existing.get("weddingDate") is not None:
            unset_fields["weddingDate"] = ""
    if "email" in set_fields:
        set_fields["emailNormalized"] = set_fields["email"].strip().lower()
    if "email" in unset_fields:
        unset_fields["emailNormalized"] = ""
    merged = {**existing, **set_fields}
    for key in unset_fields:
        merged.pop(key, None)
    set_fields["phoneDigits"] = _phone_digits(merged)
    if set_fields or unset_fields:
        set_fields["updatedAt"] = get_current_timestamp()
        ops: Dict[str, Any] = {"$set": set_fields}
        if unset_fields:
            ops["$unset"] = unset_fields
        await db.people.update_one({"_id": pid}, ops)
    if group_ids is not None:
        await set_person_groups(db, pid, group_ids)
    return await get_person_by_id(db, pid)


async def delete_person(db, person_id: str) -> bool:
    pid = clean_id(person_id)
    person = await db.people.find_one({"_id": pid}) if pid else None
    if not person:
        return False
    headed = await db.households.find_one({"headOfHousehold": pid})
    if headed and [m for m in headed.get("memberIds") or [] if m != pid]:
        raise ValueError(
            f"{person.get('firstName', '')} {person.get('lastName', '')} is the head of the household "
            f"'{headed.get('name', '')}'. Change the head of household or delete the household first."
        )
    now = get_current_timestamp()
    for hh in await db.households.find({"$or": [{"memberIds": pid}, {"headOfHousehold": pid}]}).to_list(length=None):
        remaining = [m for m in hh.get("memberIds") or [] if m != pid]
        if not remaining:
            await db.households.delete_one({"_id": hh["_id"]})
            await db.people.update_many({"originHouseholdId": hh["_id"]}, {"$unset": {"originHouseholdId": ""}})
            continue
        ops: Dict[str, Any] = {"$set": {"memberIds": remaining, "updatedAt": now}}
        if hh.get("femaleHeadOfHousehold") == pid:
            ops["$unset"] = {"femaleHeadOfHousehold": ""}
        await db.households.update_one({"_id": hh["_id"]}, ops)
    for group in await db.groups.find({"$or": [{"memberIds": pid}, {"leaderId": pid}]}).to_list(length=None):
        members = [m for m in group.get("memberIds") or [] if m != pid]
        ops = {"$set": {"memberIds": members, "memberCount": len(members), "updatedAt": now}}
        if group.get("leaderId") == pid:
            ops["$unset"] = {"leaderId": ""}
        await db.groups.update_one({"_id": group["_id"]}, ops)
    for user in await db.users.find({"personId": pid}).to_list(length=None):
        ops = {"$unset": {"personId": ""}, "$set": {"updatedAt": now}}
        if not user.get("admin"):
            ops["$set"].update({"isActive": False, "volunteer": False, "permissions": []})
        await db.users.update_one({"_id": user["_id"]}, ops)
    await db.push_subscriptions.delete_many({"personId": pid})
    for event in await db.events.find({"attendeeIds": pid}).to_list(length=None):
        attendees = [a for a in event.get("attendeeIds") or [] if a != pid]
        await db.events.update_one({"_id": event["_id"]}, {"$set": {"attendeeIds": attendees, "attendeeCount": len(attendees)}})
    result = await db.people.delete_one({"_id": pid})
    return result.deleted_count > 0


async def search_people(db, search_query: str, limit: int = 100) -> List[Dict]:
    term = (search_query or "").strip()
    if not term:
        return []
    docs = await db.people.find(search_clause(term)).sort("firstName", 1).to_list(length=limit)
    return [serialize_person(p) for p in docs]
