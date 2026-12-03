import asyncio
import random
import re
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Dict, Iterable, List, Optional

import boto3
from boto3.dynamodb.types import TypeDeserializer, TypeSerializer
from botocore.config import Config
from botocore.exceptions import ClientError

from config.aws import client_kwargs
from config.settings import settings

COLLECTIONS = (
    "users",
    "people",
    "households",
    "groups",
    "events",
    "attendance_records",
    "tasks",
    "announcements",
    "blessing_requests",
    "settings",
    "areas",
    "push_subscriptions",
    "auth_codes",
    "password_views",
)

VERSION_KEY = "_v"
MAX_WRITE_RETRIES = 30
ISO_DATETIME = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?$")
MISSING = object()

_serializer = TypeSerializer()
_deserializer = TypeDeserializer()


def new_id() -> str:
    return uuid.uuid4().hex


def to_storage(value: Any) -> Any:
    if isinstance(value, bool) or value is None or isinstance(value, (str, int, Decimal)):
        return value
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value.isoformat(timespec="microseconds")
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day).isoformat(timespec="microseconds")
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {str(k): to_storage(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [to_storage(v) for v in value]
    return str(value)


def from_storage(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, str) and ISO_DATETIME.match(value):
        return datetime.fromisoformat(value)
    if isinstance(value, dict):
        return {k: from_storage(v) for k, v in value.items()}
    if isinstance(value, (list, set)):
        return [from_storage(v) for v in value]
    return value


def _equals(actual: Any, expected: Any) -> bool:
    if actual is MISSING:
        return expected is None
    if isinstance(actual, list) and not isinstance(expected, list):
        return any(_equals(item, expected) for item in actual)
    return actual == expected


def _compare(actual: Any, expected: Any, op: str) -> bool:
    if actual is MISSING or actual is None:
        return False
    try:
        if op == "$gt":
            return actual > expected
        if op == "$gte":
            return actual >= expected
        if op == "$lt":
            return actual < expected
        return actual <= expected
    except TypeError:
        return False


def _apply_operator(actual: Any, op: str, expected: Any, options: str) -> bool:
    if op == "$in":
        return any(_equals(actual, v) for v in expected)
    if op == "$nin":
        return not any(_equals(actual, v) for v in expected)
    if op == "$ne":
        return not _equals(actual, expected)
    if op == "$eq":
        return _equals(actual, expected)
    if op == "$exists":
        return (actual is not MISSING) == bool(expected)
    if op in ("$gt", "$gte", "$lt", "$lte"):
        return _compare(actual, expected, op)
    if op == "$regex":
        flags = re.IGNORECASE if "i" in options else 0
        if isinstance(actual, list):
            return any(isinstance(v, str) and re.search(expected, v, flags) for v in actual)
        return isinstance(actual, str) and re.search(expected, actual, flags) is not None
    raise ValueError(f"Unsupported query operator {op}")


def _is_operator_dict(value: Any) -> bool:
    return isinstance(value, dict) and bool(value) and all(str(k).startswith("$") for k in value)


def matches(doc: Dict[str, Any], query: Optional[Dict[str, Any]]) -> bool:
    for key, condition in (query or {}).items():
        if key == "$or":
            if not any(matches(doc, sub) for sub in condition):
                return False
            continue
        if key == "$and":
            if not all(matches(doc, sub) for sub in condition):
                return False
            continue
        if key == "$nor":
            if any(matches(doc, sub) for sub in condition):
                return False
            continue
        actual = doc.get(key, MISSING)
        if _is_operator_dict(condition):
            options = condition.get("$options", "")
            for op, expected in condition.items():
                if op == "$options":
                    continue
                if not _apply_operator(actual, op, expected, options):
                    return False
        elif not _equals(actual, condition):
            return False
    return True


def apply_update(doc: Dict[str, Any], update: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(doc)
    for op, fields in update.items():
        if op == "$set":
            for k, v in fields.items():
                out[k] = v
        elif op == "$unset":
            for k in fields:
                out.pop(k, None)
        elif op == "$inc":
            for k, v in fields.items():
                out[k] = (out.get(k) or 0) + v
        elif op == "$addToSet":
            for k, v in fields.items():
                current = list(out.get(k) or [])
                values = v["$each"] if isinstance(v, dict) and "$each" in v else [v]
                for item in values:
                    if item not in current:
                        current.append(item)
                out[k] = current
        elif op == "$pull":
            for k, v in fields.items():
                current = list(out.get(k) or [])
                if isinstance(v, dict) and "$in" in v:
                    out[k] = [item for item in current if item not in v["$in"]]
                else:
                    out[k] = [item for item in current if item != v]
        else:
            raise ValueError(f"Unsupported update operator {op}")
    return out


def _sort_key(field: str):
    def key(doc: Dict[str, Any]):
        value = doc.get(field)
        if value is None:
            return (0, "")
        if isinstance(value, bool):
            return (1, int(value))
        if isinstance(value, (int, float)):
            return (1, value)
        if isinstance(value, datetime):
            return (2, value.isoformat())
        return (3, str(value).lower())

    return key


class InsertOneResult:
    def __init__(self, inserted_id: str):
        self.inserted_id = inserted_id


class InsertManyResult:
    def __init__(self, inserted_ids: List[str]):
        self.inserted_ids = inserted_ids


class UpdateResult:
    def __init__(self, matched_count: int, modified_count: int, upserted_id: Optional[str] = None):
        self.matched_count = matched_count
        self.modified_count = modified_count
        self.upserted_id = upserted_id


class DeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class Cursor:
    def __init__(self, collection: "Collection", query: Dict[str, Any]):
        self._collection = collection
        self._query = query
        self._sort: List[tuple] = []
        self._skip = 0
        self._limit: Optional[int] = None

    def sort(self, key: Any, direction: int = 1) -> "Cursor":
        if isinstance(key, list):
            self._sort.extend(key)
        else:
            self._sort.append((key, direction))
        return self

    def skip(self, count: int) -> "Cursor":
        self._skip = max(0, int(count))
        return self

    def limit(self, count: int) -> "Cursor":
        self._limit = int(count) if count else None
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        docs = await self._collection._matching(self._query)
        for field, direction in reversed(self._sort):
            docs.sort(key=_sort_key(field), reverse=direction < 0)
        docs = docs[self._skip:]
        cap = [n for n in (self._limit, length) if n]
        if cap:
            docs = docs[: min(cap)]
        return [_public(d) for d in docs]


def _public(doc: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(doc)
    out.pop(VERSION_KEY, None)
    return out


class Collection:
    def __init__(self, client, table_name: str):
        self._client = client
        self.table_name = table_name

    async def _run(self, fn, *args, **kwargs):
        return await asyncio.to_thread(fn, *args, **kwargs)

    def _encode(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        stored = to_storage(doc)
        return {k: _serializer.serialize(v) for k, v in stored.items()}

    def _decode(self, item: Dict[str, Any]) -> Dict[str, Any]:
        raw = {k: _deserializer.deserialize(v) for k, v in item.items()}
        return from_storage(raw)

    def _scan_all(self) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        kwargs: Dict[str, Any] = {"TableName": self.table_name, "ConsistentRead": True}
        while True:
            resp = self._client.scan(**kwargs)
            items.extend(resp.get("Items", []))
            last = resp.get("LastEvaluatedKey")
            if not last:
                break
            kwargs["ExclusiveStartKey"] = last
        return [self._decode(i) for i in items]

    def _get_by_id(self, doc_id: str) -> Optional[Dict[str, Any]]:
        resp = self._client.get_item(
            TableName=self.table_name,
            Key={"_id": {"S": doc_id}},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return self._decode(item) if item else None

    def _matching_sync(self, query: Dict[str, Any]) -> List[Dict[str, Any]]:
        doc_id = query.get("_id")
        if isinstance(doc_id, str):
            doc = self._get_by_id(doc_id) if doc_id else None
            return [doc] if doc and matches(doc, query) else []
        if isinstance(doc_id, dict) and set(doc_id) == {"$in"} and len(query) == 1:
            found = [self._get_by_id(str(i)) for i in dict.fromkeys(doc_id["$in"]) if i]
            return [d for d in found if d]
        return [d for d in self._scan_all() if matches(d, query)]

    async def _matching(self, query: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return await self._run(self._matching_sync, query or {})

    def _put_sync(self, doc: Dict[str, Any], expected_version: Optional[int], new: bool) -> None:
        kwargs: Dict[str, Any] = {"TableName": self.table_name, "Item": self._encode(doc)}
        if new:
            kwargs["ConditionExpression"] = "attribute_not_exists(#id)"
            kwargs["ExpressionAttributeNames"] = {"#id": "_id"}
        elif expected_version is None:
            kwargs["ConditionExpression"] = "attribute_exists(#id) AND attribute_not_exists(#v)"
            kwargs["ExpressionAttributeNames"] = {"#id": "_id", "#v": VERSION_KEY}
        else:
            kwargs["ConditionExpression"] = "#v = :v"
            kwargs["ExpressionAttributeNames"] = {"#v": VERSION_KEY}
            kwargs["ExpressionAttributeValues"] = {":v": {"N": str(expected_version)}}
        self._client.put_item(**kwargs)

    async def find_one(self, query: Optional[Dict[str, Any]] = None, *args, **kwargs) -> Optional[Dict[str, Any]]:
        docs = await self._matching(query)
        return _public(docs[0]) if docs else None

    def find(self, query: Optional[Dict[str, Any]] = None, *args, **kwargs) -> Cursor:
        return Cursor(self, query or {})

    async def count_documents(self, query: Optional[Dict[str, Any]] = None, *args, **kwargs) -> int:
        return len(await self._matching(query))

    async def insert_one(self, doc: Dict[str, Any], *args, **kwargs) -> InsertOneResult:
        if not doc.get("_id"):
            doc["_id"] = new_id()
        doc["_id"] = str(doc["_id"])
        stored = dict(doc)
        stored[VERSION_KEY] = 1
        await self._run(self._put_sync, stored, None, True)
        return InsertOneResult(doc["_id"])

    async def insert_many(self, docs: Iterable[Dict[str, Any]], *args, **kwargs) -> InsertManyResult:
        ids = []
        for doc in docs:
            ids.append((await self.insert_one(doc)).inserted_id)
        return InsertManyResult(ids)

    async def _update_doc(self, doc: Dict[str, Any], update: Dict[str, Any], query: Dict[str, Any]) -> bool:
        current = doc
        for attempt in range(MAX_WRITE_RETRIES):
            if attempt:
                await asyncio.sleep(random.uniform(0, 0.015 * attempt))
            version = current.get(VERSION_KEY)
            updated = apply_update(current, update)
            updated["_id"] = current["_id"]
            if _public(updated) == _public(current):
                return False
            updated[VERSION_KEY] = (version or 0) + 1
            try:
                await self._run(self._put_sync, updated, version, False)
                return True
            except ClientError as exc:
                if exc.response.get("Error", {}).get("Code") != "ConditionalCheckFailedException":
                    raise
                fresh = await self._run(self._get_by_id, current["_id"])
                if not fresh or not matches(fresh, query):
                    return False
                current = fresh
        raise RuntimeError(f"Concurrent update conflict on {self.table_name}")

    async def update_one(self, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False, *args, **kwargs) -> UpdateResult:
        docs = await self._matching(query)
        if not docs:
            if upsert:
                base = {k: v for k, v in query.items() if not str(k).startswith("$") and not _is_operator_dict(v)}
                created = apply_update(base, update)
                result = await self.insert_one(created)
                return UpdateResult(0, 0, result.inserted_id)
            return UpdateResult(0, 0)
        modified = await self._update_doc(docs[0], update, query)
        return UpdateResult(1, 1 if modified else 0)

    async def update_many(self, query: Dict[str, Any], update: Dict[str, Any], *args, **kwargs) -> UpdateResult:
        docs = await self._matching(query)
        modified = 0
        for doc in docs:
            if await self._update_doc(doc, update, query):
                modified += 1
        return UpdateResult(len(docs), modified)

    def _increment_sync(self, doc_id: str, field_name: str, by: int) -> int:
        resp = self._client.update_item(
            TableName=self.table_name,
            Key={"_id": {"S": doc_id}},
            UpdateExpression="ADD #f :n",
            ExpressionAttributeNames={"#f": field_name},
            ExpressionAttributeValues={":n": {"N": str(int(by))}},
            ReturnValues="UPDATED_NEW",
        )
        return int(resp["Attributes"][field_name]["N"])

    async def increment(self, doc_id: str, field_name: str, by: int = 1) -> int:
        """Atomically adds ``by`` to a numeric field (creating the item if needed) and returns the new value."""
        return await self._run(self._increment_sync, doc_id, field_name, by)

    def _delete_sync(self, doc_id: str) -> None:
        self._client.delete_item(TableName=self.table_name, Key={"_id": {"S": doc_id}})

    async def delete_one(self, query: Dict[str, Any], *args, **kwargs) -> DeleteResult:
        docs = await self._matching(query)
        if not docs:
            return DeleteResult(0)
        await self._run(self._delete_sync, docs[0]["_id"])
        return DeleteResult(1)

    async def delete_many(self, query: Optional[Dict[str, Any]] = None, *args, **kwargs) -> DeleteResult:
        docs = await self._matching(query)
        for doc in docs:
            await self._run(self._delete_sync, doc["_id"])
        return DeleteResult(len(docs))


class Database:
    def __init__(self, client, prefix: str):
        self.client = client
        self.prefix = prefix
        self._collections: Dict[str, Collection] = {}

    def __getattr__(self, name: str) -> Collection:
        if name.startswith("_"):
            raise AttributeError(name)
        return self[name]

    def __getitem__(self, name: str) -> Collection:
        if name not in COLLECTIONS:
            raise AttributeError(f"Unknown collection {name}")
        if name not in self._collections:
            self._collections[name] = Collection(self.client, f"{self.prefix}{name}")
        return self._collections[name]


class _State:
    db: Optional[Database] = None


_state = _State()


def build_client():
    kwargs: Dict[str, Any] = {
        **client_kwargs(),
        "config": Config(retries={"max_attempts": 10, "mode": "standard"}, max_pool_connections=50),
    }
    if settings.DYNAMODB_ENDPOINT_URL:
        kwargs["endpoint_url"] = settings.DYNAMODB_ENDPOINT_URL
    return boto3.client("dynamodb", **kwargs)


def ensure_tables_sync(client, prefix: str) -> List[str]:
    existing: set = set()
    kwargs: Dict[str, Any] = {}
    while True:
        resp = client.list_tables(**kwargs)
        existing.update(resp.get("TableNames", []))
        if not resp.get("LastEvaluatedTableName"):
            break
        kwargs["ExclusiveStartTableName"] = resp["LastEvaluatedTableName"]
    created = []
    for name in COLLECTIONS:
        table = f"{prefix}{name}"
        if table in existing:
            continue
        client.create_table(
            TableName=table,
            AttributeDefinitions=[{"AttributeName": "_id", "AttributeType": "S"}],
            KeySchema=[{"AttributeName": "_id", "KeyType": "HASH"}],
            BillingMode="PAY_PER_REQUEST",
        )
        created.append(table)
    waiter = client.get_waiter("table_exists")
    for table in created:
        waiter.wait(TableName=table, WaiterConfig={"Delay": 2, "MaxAttempts": 60})
    return created


async def connect_to_database() -> Database:
    client = build_client()
    if settings.DYNAMODB_AUTO_CREATE_TABLES:
        await asyncio.to_thread(ensure_tables_sync, client, settings.DYNAMODB_TABLE_PREFIX)
    else:
        await asyncio.to_thread(client.describe_table, TableName=f"{settings.DYNAMODB_TABLE_PREFIX}users")
    _state.db = Database(client, settings.DYNAMODB_TABLE_PREFIX)
    return _state.db


async def close_database_connection() -> None:
    _state.db = None


def get_database() -> Database:
    if _state.db is None:
        _state.db = Database(build_client(), settings.DYNAMODB_TABLE_PREFIX)
    return _state.db
