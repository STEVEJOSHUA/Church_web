import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings


async def migrate():
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    try:
        async for u in db.users.find({}):
            is_admin = u.get("admin") is True or u.get("role") == "admin"
            await db.users.update_one({"_id": u["_id"]}, {"$set": {"admin": is_admin}})
        print("Migration complete: admin boolean set on all users")
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(migrate())
