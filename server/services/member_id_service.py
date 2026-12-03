"""Member IDs (M0001, M0002, …): one per person, given out by the portal only.

Numbers come from an atomic counter, so two people can never get the same ID,
and an ID is never changed or reused, even after the person is deleted.
"""

import re
from typing import Any, Dict, Iterable, List, Optional

from utils.helpers import get_current_timestamp

PREFIX = "M"
WIDTH = 4
COUNTER_ID = "member-id-counter"
_PATTERN = re.compile(rf"^{PREFIX}(\d+)$", re.IGNORECASE)


def format_member_id(number: int) -> str:
    return f"{PREFIX}{number:0{WIDTH}d}"


def member_number(member_id: Any) -> Optional[int]:
    match = _PATTERN.match(str(member_id or "").strip())
    return int(match.group(1)) if match else None


def normalise_member_id(value: Any) -> Optional[str]:
    """'m8', 'M0008' and ' M0008 ' all mean M0008; anything else is returned as typed (so it can be reported)."""
    text = str(value or "").strip()
    if not text:
        return None
    number = member_number(text)
    return format_member_id(number) if number is not None else text


def highest_number(people: Iterable[Dict]) -> int:
    return max((member_number(p.get("memberId")) or 0 for p in people), default=0)


async def reserve_member_ids(db, count: int, floor: Optional[int] = None) -> List[str]:
    """Reserves ``count`` new consecutive IDs. ``floor`` is the highest number already in use
    (looked up when not given), so the counter can never hand out a number someone already has."""
    if count <= 0:
        return []
    if floor is None:
        floor = highest_number(await db.people.find({}).to_list(length=None))
    end = await db.settings.increment(COUNTER_ID, "value", count)
    start = end - count + 1
    if start <= floor:
        end = await db.settings.increment(COUNTER_ID, "value", floor - start + 1)
        start = end - count + 1
    return [format_member_id(n) for n in range(start, end + 1)]


async def assign_missing_member_ids(db) -> List[Dict[str, str]]:
    """Gives an ID to everyone who has none yet (oldest first)."""
    people = await db.people.find({}).to_list(length=None)
    missing = sorted((p for p in people if not p.get("memberId")), key=lambda p: (str(p.get("createdAt") or ""), p["_id"]))
    ids = await reserve_member_ids(db, len(missing), floor=highest_number(people))
    now = get_current_timestamp()
    out = []
    for person, member_id in zip(missing, ids):
        await db.people.update_one({"_id": person["_id"], "memberId": None}, {"$set": {"memberId": member_id, "updatedAt": now}})
        out.append({"id": person["_id"], "memberId": member_id, "name": f"{person.get('firstName', '')} {person.get('lastName', '')}".strip()})
    return out
