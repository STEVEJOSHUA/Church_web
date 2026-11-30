import asyncio
from datetime import date, datetime

import pytest

from config.database import apply_update, matches


def run(coro):
    return asyncio.run(coro)


def test_matcher_operators():
    doc = {"name": "Grace Group", "tags": ["a", "b"], "count": 3, "when": datetime(2026, 1, 2)}
    assert matches(doc, {"tags": "a"})
    assert matches(doc, {"name": {"$regex": "grace", "$options": "i"}})
    assert not matches(doc, {"name": {"$regex": "grace"}})
    assert matches(doc, {"missing": None})
    assert matches(doc, {"missing": {"$exists": False}})
    assert matches(doc, {"count": {"$gte": 3}, "when": {"$gte": datetime(2026, 1, 1)}})
    assert matches(doc, {"$or": [{"count": 9}, {"tags": {"$in": ["z", "b"]}}]})
    assert matches(doc, {"tags": {"$ne": "q"}})
    assert not matches(doc, {"$and": [{"count": 3}, {"name": "x"}]})


def test_apply_update_operators():
    doc = {"_id": "1", "a": 1, "list": ["x"], "gone": True}
    out = apply_update(doc, {"$set": {"b": 2}, "$inc": {"a": 2}, "$addToSet": {"list": "y"}, "$unset": {"gone": ""}})
    assert out == {"_id": "1", "a": 3, "b": 2, "list": ["x", "y"]}
    out = apply_update(out, {"$pull": {"list": "x"}, "$addToSet": {"list": "y"}})
    assert out["list"] == ["y"]


def test_crud_roundtrip_types(db):
    async def scenario():
        doc = {"name": "Ann", "birth": date(1990, 5, 1), "at": datetime(2026, 3, 4, 5, 6, 7), "score": 1.5, "n": 2, "nested": {"x": [1, 2]}, "none": None}
        res = await db.people.insert_one(doc)
        assert doc["_id"] == res.inserted_id
        got = await db.people.find_one({"_id": res.inserted_id})
        assert got["birth"] == datetime(1990, 5, 1)
        assert got["at"] == datetime(2026, 3, 4, 5, 6, 7)
        assert got["score"] == 1.5 and got["n"] == 2 and got["nested"] == {"x": [1, 2]}
        assert got["none"] is None
        assert "_v" not in got
        r = await db.people.update_one({"_id": res.inserted_id}, {"$set": {"name": "Anna"}})
        assert r.matched_count == 1 and r.modified_count == 1
        r = await db.people.update_one({"_id": res.inserted_id}, {"$set": {"name": "Anna"}})
        assert r.modified_count == 0
        assert (await db.people.find_one({"name": "Anna"}))["_id"] == res.inserted_id
        assert await db.people.count_documents({}) == 1
        assert (await db.people.delete_one({"_id": res.inserted_id})).deleted_count == 1
        assert await db.people.find_one({"_id": res.inserted_id}) is None
        assert await db.people.find_one({"_id": "does-not-exist"}) is None

    run(scenario())


def test_cursor_sort_skip_limit(db):
    async def scenario():
        for i, name in enumerate(["c", "a", "b", "d"]):
            await db.groups.insert_one({"name": name, "rank": i})
        names = [g["name"] for g in await db.groups.find({}).sort("name", 1).skip(1).limit(2).to_list(length=10)]
        assert names == ["b", "c"]
        desc = [g["name"] for g in await db.groups.find({}).sort("rank", -1).to_list(length=2)]
        assert desc == ["d", "b"]

    run(scenario())


def test_concurrent_increments_are_not_lost(db):
    async def scenario():
        res = await db.events.insert_one({"title": "x", "count": 0})
        await asyncio.gather(*[db.events.update_one({"_id": res.inserted_id}, {"$inc": {"count": 1}}) for _ in range(10)])
        assert (await db.events.find_one({"_id": res.inserted_id}))["count"] == 10

    run(scenario())


def test_conditional_update_respects_query(db):
    async def scenario():
        res = await db.events.insert_one({"attendeeIds": ["p1"]})
        r = await db.events.update_one({"_id": res.inserted_id, "attendeeIds": {"$ne": "p1"}}, {"$addToSet": {"attendeeIds": "p1"}})
        assert r.matched_count == 0

    run(scenario())


def test_unknown_collection_rejected(db):
    with pytest.raises(AttributeError):
        db.not_a_collection
