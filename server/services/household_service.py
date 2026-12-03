from typing import Dict, List, Optional

from schemas.household import HouseholdCreate, HouseholdUpdate
from schemas.person import PersonUpdate
from services.person_service import get_person_by_id, get_people_by_ids, serialize_person, update_person
from utils.helpers import clean_id, get_current_timestamp


def serialize_household(household: Optional[Dict]) -> Optional[Dict]:
    if not household:
        return None
    out = dict(household)
    out["id"] = str(out["_id"])
    out["memberIds"] = [str(m) for m in out.get("memberIds") or []]
    out["headOfHousehold"] = clean_id(out.get("headOfHousehold"))
    out["femaleHeadOfHousehold"] = clean_id(out.get("femaleHeadOfHousehold"))
    return out


def _validate_heads(member_ids: List[str], head_id: Optional[str], female_head_id: Optional[str]) -> None:
    if not head_id:
        raise ValueError("Head of household is required")
    if head_id not in member_ids:
        raise ValueError("Head of household must be one of the members")
    if female_head_id and female_head_id not in member_ids:
        raise ValueError("Spouse must be one of the members")
    if female_head_id and female_head_id == head_id:
        raise ValueError("Head of household and spouse must be different people")


async def sync_household_member_people(
    db,
    household_id: str,
    head_id: str,
    female_head_id: Optional[str],
    member_ids: List[str],
    previous_member_ids: Optional[List[str]],
) -> None:
    prev = set(previous_member_ids or [])
    for pid in prev - set(member_ids):
        previous_person = await get_person_by_id(db, pid)
        if not previous_person:
            continue
        if previous_person.get("role") == "child" and not previous_person.get("originHouseholdId"):
            await update_person(db, pid, PersonUpdate(originHouseholdId=household_id))
        await update_person(db, pid, PersonUpdate(householdId=None, role="relative"))
    for pid in member_ids:
        if pid == head_id:
            if female_head_id:
                await update_person(db, pid, PersonUpdate(householdId=household_id, role="head", maritalStatus="married"))
            else:
                await update_person(db, pid, PersonUpdate(householdId=household_id, role="head"))
        elif female_head_id and pid == female_head_id:
            await update_person(db, pid, PersonUpdate(householdId=household_id, role="spouse", maritalStatus="married"))
        else:
            existing_person = await get_person_by_id(db, pid)
            current_role = existing_person.get("role") if existing_person else None
            role = "parent" if current_role == "parent" else "child"
            if role == "child" and existing_person and not existing_person.get("originHouseholdId"):
                await update_person(db, pid, PersonUpdate(householdId=household_id, role=role, originHouseholdId=household_id))
            else:
                await update_person(db, pid, PersonUpdate(householdId=household_id, role=role))


async def assert_members_available_for_household(db, member_ids: List[str], household_id: Optional[str]) -> None:
    for pid in member_ids:
        p = await get_person_by_id(db, pid)
        if not p:
            raise ValueError("Person not found")
        hid = p.get("householdId")
        if not hid or (household_id and hid == household_id):
            continue
        if not await db.households.find_one({"_id": hid}):
            continue
        raise ValueError(f"{p.get('firstName', '')} {p.get('lastName', '')} already belongs to another household")


async def create_household(db, household_data: HouseholdCreate, household_id: Optional[str] = None) -> Dict:
    household_dict = household_data.model_dump(exclude_none=True)
    if household_id:
        household_dict["_id"] = household_id
    members = list(dict.fromkeys(m for m in (clean_id(x) for x in household_dict.get("memberIds", [])) if m))
    head = clean_id(household_dict.get("headOfHousehold"))
    if head and head not in members:
        members.insert(0, head)
    household_dict["memberIds"] = members
    household_dict["headOfHousehold"] = head
    fh = clean_id(household_dict.pop("femaleHeadOfHousehold", None))
    if fh:
        household_dict["femaleHeadOfHousehold"] = fh
    _validate_heads(members, head, fh)
    now = get_current_timestamp()
    household_dict["createdAt"] = now
    household_dict["updatedAt"] = now
    result = await db.households.insert_one(household_dict)
    return await get_household_by_id(db, result.inserted_id)


async def get_household_by_id(db, household_id: str) -> Optional[Dict]:
    hid = clean_id(household_id)
    if not hid:
        return None
    return serialize_household(await db.households.find_one({"_id": hid}))


async def get_household_by_person_id(db, person_id: str) -> Optional[Dict]:
    pid = clean_id(person_id)
    if not pid:
        return None
    return serialize_household(await db.households.find_one({"$or": [{"memberIds": pid}, {"headOfHousehold": pid}]}))


async def get_all_households(db, skip: int = 0, limit: int = 100) -> tuple[List[Dict], int]:
    docs = await db.households.find({}).sort("name", 1).to_list(length=None)
    return [serialize_household(h) for h in docs[skip: skip + limit]], len(docs)


async def update_household(db, household_id: str, household_data: HouseholdUpdate) -> Optional[Dict]:
    hid = clean_id(household_id)
    existing = await db.households.find_one({"_id": hid}) if hid else None
    if not existing:
        return None
    raw = household_data.model_dump(exclude_unset=True)
    update_dict = {k: v for k, v in raw.items() if v is not None}
    unset: Dict[str, str] = {}
    if "memberIds" in update_dict:
        update_dict["memberIds"] = list(dict.fromkeys(m for m in (clean_id(x) for x in update_dict["memberIds"]) if m))
    if "headOfHousehold" in update_dict:
        update_dict["headOfHousehold"] = clean_id(update_dict["headOfHousehold"])
    if "femaleHeadOfHousehold" in raw:
        fhv = clean_id(raw.get("femaleHeadOfHousehold"))
        if fhv:
            update_dict["femaleHeadOfHousehold"] = fhv
        else:
            update_dict.pop("femaleHeadOfHousehold", None)
            unset["femaleHeadOfHousehold"] = ""
    members = update_dict.get("memberIds", existing.get("memberIds") or [])
    head = update_dict.get("headOfHousehold", existing.get("headOfHousehold"))
    female = None if "femaleHeadOfHousehold" in unset else update_dict.get("femaleHeadOfHousehold", existing.get("femaleHeadOfHousehold"))
    _validate_heads(members, head, female)
    update_dict["updatedAt"] = get_current_timestamp()
    ops: Dict = {"$set": update_dict}
    if unset:
        ops["$unset"] = unset
    await db.households.update_one({"_id": hid}, ops)
    return await get_household_by_id(db, hid)


async def delete_household(db, household_id: str) -> bool:
    hid = clean_id(household_id)
    household = await db.households.find_one({"_id": hid}) if hid else None
    if not household:
        return False
    now = get_current_timestamp()
    await db.people.update_many({"householdId": hid}, {"$unset": {"householdId": ""}, "$set": {"updatedAt": now}})
    await db.people.update_many({"originHouseholdId": hid}, {"$unset": {"originHouseholdId": ""}, "$set": {"updatedAt": now}})
    result = await db.households.delete_one({"_id": hid})
    return result.deleted_count > 0


async def get_household_members(db, household_id: str) -> List[Dict]:
    household = await get_household_by_id(db, household_id)
    if not household:
        return []
    return await get_people_by_ids(db, household.get("memberIds", []))


async def get_family_tree(db, household_id: str) -> Optional[Dict]:
    household = await get_household_by_id(db, household_id)
    if not household:
        return None
    members = await get_household_members(db, household_id)
    by_id: Dict[str, Dict] = {m["id"]: m for m in members}
    for raw in await db.people.find({"originHouseholdId": household["id"]}).to_list(length=None):
        member = serialize_person(raw)
        if member["id"] not in by_id:
            if member.get("role") not in {"head", "spouse", "child", "parent"}:
                member["role"] = "child"
            by_id[member["id"]] = member
    return {"household": household, "members": list(by_id.values())}
