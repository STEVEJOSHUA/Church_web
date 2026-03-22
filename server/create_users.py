import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from config.security import get_password_hash
from config.settings import settings
from bson import ObjectId
from datetime import datetime, date


async def create_users():
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]

    try:
        admin_exists = await db.users.find_one({"email": "admin@church.com"})
        user_exists = await db.users.find_one({"email": "user@church.com"})

        if not admin_exists:
            admin_password_hash = get_password_hash("Admin@123")
            admin_person_id = ObjectId()
            now = datetime.utcnow()
            await db.people.insert_one(
                {
                    "_id": admin_person_id,
                    "firstName": "Admin",
                    "lastName": "User",
                    "email": "admin@church.com",
                    "phone": "0000000000",
                    "birthDate": datetime(1990, 1, 1),
                    "gender": "male",
                    "maritalStatus": "single",
                    "householdId": None,
                    "role": "head",
                    "groups": [],
                    "address": {"street": "", "city": "", "state": "", "zip": ""},
                    "joinDate": date.today(),
                    "isActive": True,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
            admin_user = {
                "_id": ObjectId(),
                "email": "admin@church.com",
                "passwordHash": admin_password_hash,
                "admin": True,
                "firstName": "Admin",
                "lastName": "User",
                "displayName": "Admin User",
                "personId": admin_person_id,
                "isActive": True,
                "createdAt": now,
                "updatedAt": now,
            }
            await db.users.insert_one(admin_user)
            print("Admin user created: admin@church.com / Admin@123")

        if not user_exists:
            user_password_hash = get_password_hash("User@123")
            member_person_id = ObjectId()
            now = datetime.utcnow()
            await db.people.insert_one(
                {
                    "_id": member_person_id,
                    "firstName": "Member",
                    "lastName": "User",
                    "email": "user@church.com",
                    "phone": "0000000001",
                    "birthDate": datetime(1992, 1, 1),
                    "gender": "female",
                    "maritalStatus": "single",
                    "householdId": None,
                    "role": "head",
                    "groups": [],
                    "address": {"street": "", "city": "", "state": "", "zip": ""},
                    "joinDate": date.today(),
                    "isActive": True,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
            regular_user = {
                "_id": ObjectId(),
                "email": "user@church.com",
                "passwordHash": user_password_hash,
                "admin": False,
                "firstName": "Member",
                "lastName": "User",
                "displayName": "Member User",
                "personId": member_person_id,
                "isActive": True,
                "createdAt": now,
                "updatedAt": now,
            }
            await db.users.insert_one(regular_user)
            print("Member user created: user@church.com / User@123")

        print(f"Total users: {await db.users.count_documents({})}")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(create_users())
