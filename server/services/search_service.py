import asyncio
from typing import Any, Dict, List

from services.person_service import search_people
from utils.helpers import escape_regex


def _text_query(term: str, fields: List[str]) -> Dict:
    pattern = escape_regex(term)
    return {"$or": [{f: {"$regex": pattern, "$options": "i"}} for f in fields]}


async def global_search(db, q: str, limit_per: int = 8) -> Dict[str, List[Dict[str, Any]]]:
    term = (q or "").strip()
    if not term:
        return {"people": [], "groups": [], "events": [], "households": []}
    limit_per = max(1, min(limit_per, 50))

    async def people_part() -> List[Dict[str, Any]]:
        raw = await search_people(db, term, limit=limit_per)
        return [
            {
                "id": p["id"],
                "title": f"{p.get('firstName') or ''} {p.get('lastName') or ''}".strip(),
                "subtitle": p.get("email") or p.get("mobilePhone") or p.get("phone"),
                "kind": "person",
            }
            for p in raw
        ]

    async def collection_part(collection, fields, title_key, subtitle_key, kind) -> List[Dict[str, Any]]:
        docs = await collection.find(_text_query(term, fields)).sort(title_key, 1).limit(limit_per).to_list(length=limit_per)
        return [{"id": d["_id"], "title": d.get(title_key, ""), "subtitle": d.get(subtitle_key) if subtitle_key else None, "kind": kind} for d in docs]

    people, groups, events, households = await asyncio.gather(
        people_part(),
        collection_part(db.groups, ["name", "description", "category"], "name", "category", "group"),
        collection_part(db.events, ["title", "description", "category"], "title", "category", "event"),
        collection_part(db.households, ["name"], "name", None, "household"),
    )
    return {"people": people, "groups": groups, "events": events, "households": households}
