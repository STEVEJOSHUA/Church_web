from typing import Any, Dict, List, Optional, Tuple

from schemas.household import HouseholdCreate
from schemas.person import PersonCreate
from services.household_service import create_household
from services.person_service import create_person, get_person_by_id
from utils.helpers import coerce_date_fields_to_datetime, get_current_timestamp


def _sort_key(p: Dict[str, Any]) -> Tuple[str, str]:
    return (p.get("firstName") or "", p.get("lastName") or "")


def _full_name(p: Dict[str, Any]) -> str:
    return f"{p.get('firstName', '')} {p.get('lastName', '')}".strip()


def _household_head(a: Dict[str, Any], b: Dict[str, Any]) -> Dict[str, Any]:
    males = [p for p in (a, b) if p.get("gender") == "male"]
    if len(males) == 1:
        return males[0]
    return sorted(males or [a, b], key=_sort_key)[0]


def _is_married(person: Dict[str, Any]) -> bool:
    return (person.get("maritalStatus") or "").strip().lower() == "married"


async def _check_detachable(db, person: Dict[str, Any]) -> None:
    pid = person["id"]
    for hh in await db.households.find({"memberIds": pid}).to_list(length=None):
        remaining = [m for m in hh.get("memberIds") or [] if m != pid]
        if hh.get("headOfHousehold") == pid and remaining:
            raise ValueError(
                f"{_full_name(person)} is the head of '{hh.get('name', '')}'. Change that household's head before recording this marriage."
            )


async def _detach_from_households(db, person: Dict[str, Any]) -> None:
    pid = person["id"]
    now = get_current_timestamp()
    if person.get("role") == "child" and person.get("householdId") and not person.get("originHouseholdId"):
        await db.people.update_one({"_id": pid}, {"$set": {"originHouseholdId": person["householdId"]}})
    for hh in await db.households.find({"memberIds": pid}).to_list(length=None):
        remaining = [m for m in hh.get("memberIds") or [] if m != pid]
        if not remaining:
            await db.households.delete_one({"_id": hh["_id"]})
            continue
        ops: Dict[str, Any] = {"$set": {"memberIds": remaining, "updatedAt": now}}
        if hh.get("femaleHeadOfHousehold") == pid:
            ops["$unset"] = {"femaleHeadOfHousehold": ""}
        await db.households.update_one({"_id": hh["_id"]}, ops)


async def create_household_from_marriage(
    db,
    person_id: str,
    spouse_person_id: Optional[str],
    new_spouse: Optional[PersonCreate],
    created_by_user_id: str,
    wedding_date,
) -> Dict[str, Any]:
    pa = await get_person_by_id(db, person_id)
    if not pa:
        raise ValueError("Person not found")
    if _is_married(pa):
        raise ValueError("Selected person is already married")
    pb = None
    if spouse_person_id:
        pb = await get_person_by_id(db, spouse_person_id)
        if not pb:
            raise ValueError("Spouse not found")
        if _is_married(pb):
            raise ValueError("Spouse is already married")
        if pa["id"] == pb["id"]:
            raise ValueError("Cannot marry the same person")
    elif new_spouse:
        if (new_spouse.maritalStatus or "").strip().lower() == "married":
            raise ValueError("New spouse cannot already be married")
    else:
        raise ValueError("Spouse is required")

    await _check_detachable(db, pa)
    if pb:
        await _check_detachable(db, pb)
    await _detach_from_households(db, pa)
    if pb:
        await _detach_from_households(db, pb)
    else:
        pb = await create_person(db, new_spouse, created_by_user_id)

    pa = await get_person_by_id(db, pa["id"])
    head = _household_head(pa, pb)
    spouse = pb if head["id"] == pa["id"] else pa
    addr_a = pa.get("address") or {}
    addr_b = pb.get("address") or {}
    addr = addr_a if (addr_a.get("street") or addr_a.get("city")) else addr_b
    if not addr:
        addr = {"street": "", "city": "", "state": "", "zip": ""}
    phone = (head.get("mobilePhone") or head.get("phone") or spouse.get("mobilePhone") or spouse.get("phone") or "").strip()
    email = (head.get("email") or spouse.get("email") or "").strip() or None
    member_ids: List[str] = [head["id"], spouse["id"]]
    household = await create_household(
        db,
        HouseholdCreate(
            name=f"{_full_name(head)} Family",
            address=addr,
            phone=phone,
            email=email,
            memberIds=member_ids,
            headOfHousehold=head["id"],
            femaleHeadOfHousehold=spouse["id"] if spouse.get("gender") == "female" else None,
        ),
    )
    payload = {"weddingDate": wedding_date}
    coerce_date_fields_to_datetime(payload, ("weddingDate",))
    now = get_current_timestamp()
    for pid, role in ((head["id"], "head"), (spouse["id"], "spouse")):
        await db.people.update_one(
            {"_id": pid},
            {"$set": {"householdId": household["id"], "maritalStatus": "married", "role": role, "weddingDate": payload["weddingDate"], "updatedAt": now}},
        )
    out = dict(household)
    out["members"] = [await get_person_by_id(db, head["id"]), await get_person_by_id(db, spouse["id"])]
    return out
