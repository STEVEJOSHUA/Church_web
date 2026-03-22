from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings
from typing import Optional

class Database:
    client: Optional[AsyncIOMotorClient] = None

database = Database()

async def connect_to_mongo():
    database.client = AsyncIOMotorClient(settings.MONGODB_URL)
    await database.client.admin.command('ping')

async def close_mongo_connection():
    if database.client:
        database.client.close()

def get_database():
    return database.client[settings.MONGODB_DB_NAME]

