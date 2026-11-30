from typing import Dict, Iterable, List, Optional

from schemas.group import GroupCreate, GroupUpdate
from utils.helpers import clean_id, get_current_timestamp


def _serialize_group_doc(group: Dict) -> Dict:
    out = dict(group)
    out["id"] = str(out["_id"])
    out["memberIds"] = [str(m) for m in out.get("memberIds") or []]
    out["memberCount"] = len(out["memberIds"])
    out["leaderId"] = clean_id(out.get("leaderId"))
    return out


async def _existing_person_ids(db, person_ids: Iterable[str]) -> List[str]:
    ids = list(dict.fromkeys(p for p in (clean_id(x) for x in person_ids) if p))
    if not ids:
        return []
    found = {d["_id"] for d in await db.people.find({"_id": {"$in": ids}}).to_list(length=None)}
    if any(i not in found for i in ids):
        raise ValueError("One or more selected members no longer exist")
    return ids


async def refresh_people_groups(db, person_ids: Iterable[str]) -> None:
    ids = list(dict.fromkeys(p for p in (clean_id(x) for x in person_ids) if p))
    if not ids:
        return
    groups = await db.groups.find({}).to_list(length=None)
    now = get_current_timestamp()
    for pid in ids:
        mine = [g["_id"] for g in groups if pid in (g.get("memberIds") or [])]
        await db.people.update_one({"_id": pid}, {"$set": {"groups": mine, "updatedAt": now}})


async def set_person_groups(db, person_id: str, group_ids: List[str]) -> None:
    pid = clean_id(person_id)
    wanted = set(g for g in (clean_id(x) for x in group_ids) if g)
    groups = await db.groups.find({}).to_list(length=None)
    if wanted - {g["_id"] for g in groups}:
        raise ValueError("One or more selected groups no longer exist")
    now = get_current_timestamp()
    for g in groups:
        members = list(g.get("memberIds") or [])
        if g["_id"] in wanted and pid not in members:
            members.append(pid)
        elif g["_id"] not in wanted and pid in members:
            members.remove(pid)
        else:
            continue
        await db.groups.update_one({"_id": g["_id"]}, {"$set": {"memberIds": members, "memberCount": len(members), "updatedAt": now}})
    await refresh_people_groups(db, [pid])


async def get_groups_for_person(db, person_id: str, skip: int = 0, limit: int = 100, category: Optional[str] = None) -> List[Dict]:
    pid = clean_id(person_id)
    if not pid:
        return []
    query: Dict = {"memberIds": pid}
    if category:
        query["category"] = category
    raw = await db.groups.find(query).sort("name", 1).skip(skip).limit(limit).to_list(length=limit)
    return [_serialize_group_doc(g) for g in raw]


async def create_group(db, group_data: GroupCreate) -> Dict:
    group_dict = group_data.model_dump()
    group_dict["memberIds"] = await _existing_person_ids(db, group_dict.get("memberIds") or [])
    leader = clean_id(group_dict.get("leaderId"))
    if leader:
        await _existing_person_ids(db, [leader])
    group_dict["leaderId"] = leader
    group_dict["memberCount"] = len(group_dict["memberIds"])
    now = get_current_timestamp()
    group_dict["createdAt"] = now
    group_dict["updatedAt"] = now
    result = await db.groups.insert_one(group_dict)
    await refresh_people_groups(db, group_dict["memberIds"])
    return await get_group_by_id(db, result.inserted_id)


async def get_group_by_id(db, group_id: str) -> Optional[Dict]:
    gid = clean_id(group_id)
    group = await db.groups.find_one({"_id": gid}) if gid else None
    return _serialize_group_doc(group) if group else None


async def get_all_groups(db, skip: int = 0, limit: int = 100, category: Optional[str] = None) -> List[Dict]:
    query = {"category": category} if category else {}
    groups = await db.groups.find(query).sort("name", 1).skip(skip).limit(limit).to_list(length=limit)
    return [_serialize_group_doc(g) for g in groups]


async def update_group(db, group_id: str, group_data: GroupUpdate) -> Optional[Dict]:
    gid = clean_id(group_id)
    existing = await db.groups.find_one({"_id": gid}) if gid else None
    if not existing:
        return None
    raw = group_data.model_dump(exclude_unset=True)
    update_dict = {k: v for k, v in raw.items() if v is not None}
    unset: Dict[str, str] = {}
    affected: List[str] = []
    if "memberIds" in update_dict:
        update_dict["memberIds"] = await _existing_person_ids(db, update_dict["memberIds"])
        update_dict["memberCount"] = len(update_dict["memberIds"])
        affected = list(set(existing.get("memberIds") or []) ^ set(update_dict["memberIds"]))
    if "leaderId" in raw:
        leader = clean_id(raw.get("leaderId"))
        if leader:
            await _existing_person_ids(db, [leader])
            update_dict["leaderId"] = leader
        else:
            update_dict.pop("leaderId", None)
            unset["leaderId"] = ""
    update_dict["updatedAt"] = get_current_timestamp()
    ops: Dict = {"$set": update_dict}
    if unset:
        ops["$unset"] = unset
    await db.groups.update_one({"_id": gid}, ops)
    await refresh_people_groups(db, affected)
    return await get_group_by_id(db, gid)


async def delete_group(db, group_id: str) -> bool:
    gid = clean_id(group_id)
    group = await db.groups.find_one({"_id": gid}) if gid else None
    if not group:
        return False
    await db.groups.delete_one({"_id": gid})
    await refresh_people_groups(db, group.get("memberIds") or [])
    await db.events.update_many({"groupId": gid}, {"$unset": {"groupId": ""}})
    return True


async def add_member_to_group(db, group_id: str, person_id: str) -> Optional[Dict]:
    gid = clean_id(group_id)
    group = await db.groups.find_one({"_id": gid}) if gid else None
    if not group:
        return None
    pid = (await _existing_person_ids(db, [person_id]))[0]
    members = list(group.get("memberIds") or [])
    if pid not in members:
        members.append(pid)
        await db.groups.update_one({"_id": gid}, {"$set": {"memberIds": members, "memberCount": len(members), "updatedAt": get_current_timestamp()}})
        await refresh_people_groups(db, [pid])
    return await get_group_by_id(db, gid)


async def remove_member_from_group(db, group_id: str, person_id: str) -> Optional[Dict]:
    gid = clean_id(group_id)
    group = await db.groups.find_one({"_id": gid}) if gid else None
    if not group:
        return None
    pid = clean_id(person_id)
    members = [m for m in group.get("memberIds") or [] if m != pid]
    if len(members) != len(group.get("memberIds") or []):
        await db.groups.update_one({"_id": gid}, {"$set": {"memberIds": members, "memberCount": len(members), "updatedAt": get_current_timestamp()}})
        await refresh_people_groups(db, [pid])
    return await get_group_by_id(db, gid)
