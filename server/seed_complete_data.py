"""
Comprehensive Test Data Seed Script for Church Management System
This script creates all necessary data to test every feature of the application.

Usage: python seed_complete_data.py

Features covered:
- Users (Admin & Regular users with linked persons)
- People (with proper household and group assignments)
- Households (with members and family relationships)
- Groups (with leaders and members)
- Events (public, private, with RSVPs)
- Attendance Records
- Announcements (different priorities)
- Tasks (assigned to people and groups)
- Blessing Requests (pending, replied, completed)
- Settings (church settings with service times)
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings
from config.security import get_password_hash
from bson import ObjectId
from datetime import datetime, timedelta

async def clear_all_collections(db):
    """Clear all collections before seeding"""
    collections = [
        'users', 'people', 'households', 'groups', 'events',
        'attendance_records', 'announcements', 'tasks', 'blessing_requests', 'settings'
    ]
    for collection in collections:
        await db[collection].delete_many({})
    print("🗑️  Cleared all existing data\n")

async def seed_data():
    # Connect to MongoDB
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    
    try:
        print("=" * 70)
        print("🌱 CHURCH MANAGEMENT SYSTEM - COMPREHENSIVE DATA SEEDING")
        print("=" * 70 + "\n")
        
        # Clear existing data
        await clear_all_collections(db)
        
        # ============================================================
        # 1. CREATE PEOPLE FIRST (needed for user linking)
        # ============================================================
        print("👥 Creating people...")
        
        # Pre-generate ObjectIds so we can link everything properly
        person_ids = [ObjectId() for _ in range(10)]
        household_ids = [ObjectId() for _ in range(4)]
        group_ids = [ObjectId() for _ in range(5)]
        
        people_data = [
            # Person 0: Admin Person (John Smith - Head of Smith Family)
            {
                "_id": person_ids[0],
                "firstName": "John",
                "lastName": "Smith",
                "middleName": "Michael",
                "nickName": "Johnny",
                "email": "admin@church.com",
                "phone": "(217) 555-0101",
                "mobilePhone": "(217) 555-1001",
                "birthDate": datetime(1975, 5, 15),
                "gender": "male",
                "maritalStatus": "married",
                "householdId": str(household_ids[0]),
                "role": "head",
                "groups": [str(group_ids[0]), str(group_ids[2]), str(group_ids[4])],
                "avatar": None,
                "address": {
                    "street": "123 Main Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "joinDate": datetime(2015, 1, 10),
                "isActive": True,
                "notes": "Church Pastor and Admin. Member since 2015.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 1: Regular User (Mary Smith - Spouse)
            {
                "_id": person_ids[1],
                "firstName": "Mary",
                "lastName": "Smith",
                "middleName": "Jane",
                "nickName": "Mare",
                "email": "user@church.com",
                "phone": "(217) 555-0101",
                "mobilePhone": "(217) 555-1002",
                "birthDate": datetime(1978, 3, 20),
                "gender": "female",
                "maritalStatus": "married",
                "householdId": str(household_ids[0]),
                "role": "spouse",
                "groups": [str(group_ids[0]), str(group_ids[1]), str(group_ids[3])],
                "avatar": None,
                "address": {
                    "street": "123 Main Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "joinDate": datetime(2015, 1, 10),
                "isActive": True,
                "notes": "Choir director. Very active in church activities.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 2: Child of Smith Family
            {
                "_id": person_ids[2],
                "firstName": "David",
                "lastName": "Smith",
                "middleName": None,
                "nickName": "Dave",
                "email": "david.smith@church.com",
                "phone": "(217) 555-0101",
                "mobilePhone": "(217) 555-1003",
                "birthDate": datetime(2005, 7, 12),
                "gender": "male",
                "maritalStatus": "single",
                "householdId": str(household_ids[0]),
                "role": "child",
                "groups": [str(group_ids[2])],
                "avatar": None,
                "address": {
                    "street": "123 Main Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "joinDate": datetime(2015, 1, 10),
                "isActive": True,
                "notes": "Youth group member. Active in community service.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 3: James Johnson - Single person household
            {
                "_id": person_ids[3],
                "firstName": "James",
                "lastName": "Johnson",
                "middleName": "Robert",
                "nickName": "Jim",
                "email": "james.johnson@church.com",
                "phone": "(217) 555-0103",
                "mobilePhone": "(217) 555-1004",
                "birthDate": datetime(1970, 11, 30),
                "gender": "male",
                "maritalStatus": "single",
                "householdId": str(household_ids[1]),
                "role": "head",
                "groups": [str(group_ids[2]), str(group_ids[4])],
                "avatar": None,
                "address": {
                    "street": "456 Oak Avenue",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62702"
                },
                "joinDate": datetime(2018, 6, 15),
                "isActive": True,
                "notes": "Bible study leader. Volunteer coordinator.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 4: Sarah Davis - Head of Davis Family
            {
                "_id": person_ids[4],
                "firstName": "Sarah",
                "lastName": "Davis",
                "middleName": "Elizabeth",
                "nickName": None,
                "email": "sarah.davis@church.com",
                "phone": "(217) 555-0104",
                "mobilePhone": "(217) 555-1005",
                "birthDate": datetime(1985, 2, 28),
                "gender": "female",
                "maritalStatus": "married",
                "householdId": str(household_ids[2]),
                "role": "head",
                "groups": [str(group_ids[1]), str(group_ids[3])],
                "avatar": None,
                "address": {
                    "street": "789 Elm Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "joinDate": datetime(2020, 3, 20),
                "isActive": True,
                "notes": "Children's ministry leader.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 5: Michael Davis - Spouse
            {
                "_id": person_ids[5],
                "firstName": "Michael",
                "lastName": "Davis",
                "middleName": "Thomas",
                "nickName": "Mike",
                "email": "michael.davis@church.com",
                "phone": "(217) 555-0104",
                "mobilePhone": "(217) 555-1006",
                "birthDate": datetime(1983, 8, 10),
                "gender": "male",
                "maritalStatus": "married",
                "householdId": str(household_ids[2]),
                "role": "spouse",
                "groups": [str(group_ids[2]), str(group_ids[4])],
                "avatar": None,
                "address": {
                    "street": "789 Elm Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "joinDate": datetime(2020, 3, 20),
                "isActive": True,
                "notes": "Youth group leader. Deacon.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 6: Emma Davis - Child
            {
                "_id": person_ids[6],
                "firstName": "Emma",
                "lastName": "Davis",
                "middleName": None,
                "nickName": "Em",
                "email": "emma.davis@church.com",
                "phone": "(217) 555-0104",
                "mobilePhone": "(217) 555-1007",
                "birthDate": datetime(2010, 4, 5),
                "gender": "female",
                "maritalStatus": "single",
                "householdId": str(household_ids[2]),
                "role": "child",
                "groups": [str(group_ids[3])],
                "avatar": None,
                "address": {
                    "street": "789 Elm Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "joinDate": datetime(2020, 3, 20),
                "isActive": True,
                "notes": "Children's choir member.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 7: Robert Wilson - New member
            {
                "_id": person_ids[7],
                "firstName": "Robert",
                "lastName": "Wilson",
                "middleName": "Andrew",
                "nickName": "Bob",
                "email": "robert.wilson@church.com",
                "phone": "(217) 555-0107",
                "mobilePhone": "(217) 555-1008",
                "birthDate": datetime(1990, 12, 15),
                "gender": "male",
                "maritalStatus": "single",
                "householdId": str(household_ids[3]),
                "role": "head",
                "groups": [str(group_ids[0]), str(group_ids[4])],
                "avatar": None,
                "address": {
                    "street": "321 Pine Road",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62704"
                },
                "joinDate": datetime.utcnow() - timedelta(days=15),  # New member this month
                "isActive": True,
                "notes": "New member. Interested in choir and volunteering.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 8: Jennifer Brown - Head of Brown household
            {
                "_id": person_ids[8],
                "firstName": "Jennifer",
                "lastName": "Brown",
                "middleName": "Marie",
                "nickName": "Jen",
                "email": "jennifer.brown@church.com",
                "phone": "(217) 555-0108",
                "mobilePhone": "(217) 555-1009",
                "birthDate": datetime(1988, 6, 22),
                "gender": "female",
                "maritalStatus": "widowed",
                "householdId": None,  # No household assigned yet
                "role": "head",
                "groups": [str(group_ids[1]), str(group_ids[4])],
                "avatar": None,
                "address": {
                    "street": "555 Cedar Lane",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62705"
                },
                "joinDate": datetime(2022, 9, 1),
                "isActive": True,
                "notes": "Single mother. Active in women's ministry.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Person 9: Inactive member
            {
                "_id": person_ids[9],
                "firstName": "Thomas",
                "lastName": "Anderson",
                "middleName": None,
                "nickName": "Tom",
                "email": "thomas.anderson@church.com",
                "phone": "(217) 555-0109",
                "mobilePhone": "(217) 555-1010",
                "birthDate": datetime(1965, 1, 1),
                "gender": "male",
                "maritalStatus": "divorced",
                "householdId": None,
                "role": "head",
                "groups": [],
                "avatar": None,
                "address": {
                    "street": "999 Maple Drive",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62706"
                },
                "joinDate": datetime(2010, 1, 1),
                "isActive": False,  # Inactive member
                "notes": "Moved out of town. Contact for updates.",
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.people.insert_many(people_data)
        print(f"  ✓ Created {len(people_data)} people\n")
        
        # ============================================================
        # 2. CREATE USERS (Admin and Regular with personId linked)
        # ============================================================
        print("🔐 Creating users...")
        
        admin_id = ObjectId()
        user_id = ObjectId()
        user2_id = ObjectId()
        
        users_data = [
            {
                "_id": admin_id,
                "email": "admin@church.com",
                "passwordHash": get_password_hash("Admin@123"),
                "admin": True,
                "firstName": "John",
                "lastName": "Smith",
                "displayName": "Pastor John Smith",
                "personId": person_ids[0],  # Linked to John Smith
                "isActive": True,
                "lastLogin": None,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": user_id,
                "email": "user@church.com",
                "passwordHash": get_password_hash("User@123"),
                "admin": False,
                "firstName": "Mary",
                "lastName": "Smith",
                "displayName": "Mary Smith",
                "personId": person_ids[1],  # Linked to Mary Smith
                "isActive": True,
                "lastLogin": None,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": user2_id,
                "email": "sarah.davis@church.com",
                "passwordHash": get_password_hash("User@123"),
                "admin": False,
                "firstName": "Sarah",
                "lastName": "Davis",
                "displayName": "Sarah Davis",
                "personId": person_ids[4],  # Linked to Sarah Davis
                "isActive": True,
                "lastLogin": None,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.users.insert_many(users_data)
        print(f"  ✓ Created {len(users_data)} users\n")
        
        # ============================================================
        # 3. CREATE HOUSEHOLDS
        # ============================================================
        print("🏠 Creating households...")
        
        households_data = [
            {
                "_id": household_ids[0],
                "name": "Smith Family",
                "address": {
                    "street": "123 Main Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "phone": "(217) 555-0101",
                "email": "smith.family@church.com",
                "headOfHousehold": str(person_ids[0]),
                "memberIds": [str(person_ids[0]), str(person_ids[1]), str(person_ids[2])],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": household_ids[1],
                "name": "Johnson Household",
                "address": {
                    "street": "456 Oak Avenue",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62702"
                },
                "phone": "(217) 555-0103",
                "email": "james.johnson@church.com",
                "headOfHousehold": str(person_ids[3]),
                "memberIds": [str(person_ids[3])],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": household_ids[2],
                "name": "Davis Family",
                "address": {
                    "street": "789 Elm Street",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "phone": "(217) 555-0104",
                "email": "davis.family@church.com",
                "headOfHousehold": str(person_ids[4]),
                "memberIds": [str(person_ids[4]), str(person_ids[5]), str(person_ids[6])],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": household_ids[3],
                "name": "Wilson Household",
                "address": {
                    "street": "321 Pine Road",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62704"
                },
                "phone": "(217) 555-0107",
                "email": "robert.wilson@church.com",
                "headOfHousehold": str(person_ids[7]),
                "memberIds": [str(person_ids[7])],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.households.insert_many(households_data)
        print(f"  ✓ Created {len(households_data)} households\n")
        
        # ============================================================
        # 4. CREATE GROUPS
        # ============================================================
        print("👥 Creating groups...")
        
        groups_data = [
            {
                "_id": group_ids[0],
                "name": "Choir",
                "description": "Church choir for Sunday worship services and special events. Practice every Wednesday evening.",
                "category": "music",
                "leaderId": str(person_ids[1]),  # Mary Smith
                "memberIds": [str(person_ids[0]), str(person_ids[1]), str(person_ids[7])],
                "photo": None,
                "trackAttendance": True,
                "tags": ["music", "worship", "performance"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": group_ids[1],
                "name": "Women's Ministry",
                "description": "Fellowship and support group for women of all ages. Monthly meetings and events.",
                "category": "fellowship",
                "leaderId": str(person_ids[4]),  # Sarah Davis
                "memberIds": [str(person_ids[1]), str(person_ids[4]), str(person_ids[8])],
                "photo": None,
                "trackAttendance": True,
                "tags": ["women", "fellowship", "support"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": group_ids[2],
                "name": "Youth Group",
                "description": "Youth group for teens ages 13-18. Weekly meetings, outings, and summer camps.",
                "category": "youth",
                "leaderId": str(person_ids[5]),  # Michael Davis
                "memberIds": [str(person_ids[2]), str(person_ids[3]), str(person_ids[5])],
                "photo": None,
                "trackAttendance": True,
                "tags": ["youth", "teens", "outreach"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": group_ids[3],
                "name": "Children's Ministry",
                "description": "Sunday school and activities for children ages 3-12.",
                "category": "children",
                "leaderId": str(person_ids[4]),  # Sarah Davis
                "memberIds": [str(person_ids[1]), str(person_ids[4]), str(person_ids[6])],
                "photo": None,
                "trackAttendance": True,
                "tags": ["children", "sunday school", "education"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": group_ids[4],
                "name": "Bible Study",
                "description": "Weekly Bible study and discussion group. Open to all members.",
                "category": "spiritual",
                "leaderId": str(person_ids[3]),  # James Johnson
                "memberIds": [str(person_ids[0]), str(person_ids[3]), str(person_ids[5]), str(person_ids[7]), str(person_ids[8])],
                "photo": None,
                "trackAttendance": True,
                "tags": ["bible", "study", "spiritual growth"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.groups.insert_many(groups_data)
        print(f"  ✓ Created {len(groups_data)} groups\n")
        
        # ============================================================
        # 5. CREATE EVENTS
        # ============================================================
        print("📅 Creating events...")
        
        today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        event_ids = [ObjectId() for _ in range(8)]
        
        events_data = [
            # Upcoming public event
            {
                "_id": event_ids[0],
                "title": "Sunday Worship Service",
                "description": "Join us for our regular Sunday morning worship service featuring praise, worship, and a message from Pastor John.",
                "startDate": today + timedelta(days=(6 - today.weekday()) % 7 + 1),  # Next Sunday
                "endDate": today + timedelta(days=(6 - today.weekday()) % 7 + 1),
                "startTime": "09:00",
                "endTime": "11:00",
                "location": {
                    "name": "Main Sanctuary",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "worship",
                "capacity": 500,
                "isPublic": True,
                "requiresRSVP": False,
                "groupId": None,
                "status": "upcoming",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(person_ids[0]), str(person_ids[1]), str(person_ids[2]), str(person_ids[3])],
                "attendeeCount": 4,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Upcoming group event (private)
            {
                "_id": event_ids[1],
                "title": "Choir Practice",
                "description": "Weekly choir practice session. Please bring your sheet music.",
                "startDate": today + timedelta(days=3),
                "endDate": today + timedelta(days=3),
                "startTime": "18:00",
                "endTime": "19:30",
                "location": {
                    "name": "Music Room",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "music",
                "capacity": 30,
                "isPublic": False,
                "requiresRSVP": True,
                "groupId": str(group_ids[0]),
                "status": "upcoming",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(person_ids[0]), str(person_ids[1]), str(person_ids[7])],
                "attendeeCount": 3,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Youth outing
            {
                "_id": event_ids[2],
                "title": "Youth Summer Camp",
                "description": "Annual youth summer camp at Lake Springfield. Three days of fun, fellowship, and spiritual growth.",
                "startDate": today + timedelta(days=30),
                "endDate": today + timedelta(days=32),
                "startTime": "08:00",
                "endTime": "18:00",
                "location": {
                    "name": "Lake Springfield Camp",
                    "address": "1000 Lake Road",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "youth",
                "capacity": 50,
                "isPublic": True,
                "requiresRSVP": True,
                "groupId": str(group_ids[2]),
                "status": "upcoming",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(person_ids[2]), str(person_ids[5])],
                "attendeeCount": 2,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Bible study
            {
                "_id": event_ids[3],
                "title": "Wednesday Bible Study",
                "description": "Weekly Bible study session. This week: Book of Romans, Chapter 8.",
                "startDate": today + timedelta(days=2),
                "endDate": today + timedelta(days=2),
                "startTime": "19:00",
                "endTime": "20:30",
                "location": {
                    "name": "Fellowship Hall",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "spiritual",
                "capacity": 40,
                "isPublic": False,
                "requiresRSVP": False,
                "groupId": str(group_ids[4]),
                "status": "upcoming",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(person_ids[0]), str(person_ids[3]), str(person_ids[5])],
                "attendeeCount": 3,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Completed event (past)
            {
                "_id": event_ids[4],
                "title": "Easter Sunday Service",
                "description": "Special Easter worship service celebrating the resurrection of Christ.",
                "startDate": today - timedelta(days=30),
                "endDate": today - timedelta(days=30),
                "startTime": "09:00",
                "endTime": "12:00",
                "location": {
                    "name": "Main Sanctuary",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "worship",
                "capacity": 500,
                "isPublic": True,
                "requiresRSVP": False,
                "groupId": None,
                "status": "completed",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(p) for p in person_ids[:8]],
                "attendeeCount": 8,
                "createdAt": datetime.utcnow() - timedelta(days=60),
                "updatedAt": datetime.utcnow() - timedelta(days=30)
            },
            # Ongoing event
            {
                "_id": event_ids[5],
                "title": "Food Drive",
                "description": "Community food drive. Collecting non-perishable items throughout the month.",
                "startDate": today - timedelta(days=5),
                "endDate": today + timedelta(days=25),
                "startTime": "08:00",
                "endTime": "20:00",
                "location": {
                    "name": "Church Lobby",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "outreach",
                "capacity": None,
                "isPublic": True,
                "requiresRSVP": False,
                "groupId": None,
                "status": "ongoing",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [],
                "attendeeCount": 0,
                "createdAt": datetime.utcnow() - timedelta(days=10),
                "updatedAt": datetime.utcnow()
            },
            # Women's ministry event
            {
                "_id": event_ids[6],
                "title": "Women's Brunch",
                "description": "Monthly women's fellowship brunch. Join us for food, fellowship, and encouragement.",
                "startDate": today + timedelta(days=14),
                "endDate": today + timedelta(days=14),
                "startTime": "10:00",
                "endTime": "12:00",
                "location": {
                    "name": "Fellowship Hall",
                    "address": "100 Church Street",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "fellowship",
                "capacity": 50,
                "isPublic": False,
                "requiresRSVP": True,
                "groupId": str(group_ids[1]),
                "status": "upcoming",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [str(person_ids[1]), str(person_ids[4]), str(person_ids[8])],
                "attendeeCount": 3,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Cancelled event
            {
                "_id": event_ids[7],
                "title": "Outdoor Picnic (CANCELLED)",
                "description": "This event has been cancelled due to weather forecast.",
                "startDate": today + timedelta(days=7),
                "endDate": today + timedelta(days=7),
                "startTime": "12:00",
                "endTime": "16:00",
                "location": {
                    "name": "City Park",
                    "address": "Park Avenue",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "fellowship",
                "capacity": 100,
                "isPublic": True,
                "requiresRSVP": True,
                "groupId": None,
                "status": "cancelled",
                "createdBy": str(person_ids[0]),
                "attendeeIds": [],
                "attendeeCount": 0,
                "createdAt": datetime.utcnow() - timedelta(days=7),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.events.insert_many(events_data)
        print(f"  ✓ Created {len(events_data)} events\n")
        
        # ============================================================
        # 6. CREATE ATTENDANCE RECORDS
        # ============================================================
        print("✅ Creating attendance records...")
        
        attendance_data = []
        # Attendance for completed Easter service
        for person_id in person_ids[:8]:
            attendance_data.append({
                "_id": ObjectId(),
                "personId": ObjectId(str(person_id)),
                "eventId": event_ids[4],
                "checkInTime": datetime.utcnow() - timedelta(days=30, hours=9),
                "checkOutTime": datetime.utcnow() - timedelta(days=30, hours=6),
                "notes": "Present for Easter service",
                "createdAt": datetime.utcnow() - timedelta(days=30)
            })
        
        # Attendance for a recent Sunday service
        for person_id in person_ids[:5]:
            attendance_data.append({
                "_id": ObjectId(),
                "personId": ObjectId(str(person_id)),
                "eventId": event_ids[0],
                "checkInTime": datetime.utcnow() - timedelta(days=7, hours=9),
                "checkOutTime": datetime.utcnow() - timedelta(days=7, hours=6),
                "notes": None,
                "createdAt": datetime.utcnow() - timedelta(days=7)
            })
        
        # Attendance for choir practice
        for person_id in [person_ids[0], person_ids[1], person_ids[7]]:
            attendance_data.append({
                "_id": ObjectId(),
                "personId": ObjectId(str(person_id)),
                "eventId": event_ids[1],
                "checkInTime": datetime.utcnow() - timedelta(days=3, hours=6),
                "checkOutTime": datetime.utcnow() - timedelta(days=3, hours=4),
                "notes": None,
                "createdAt": datetime.utcnow() - timedelta(days=3)
            })
        
        await db.attendance_records.insert_many(attendance_data)
        print(f"  ✓ Created {len(attendance_data)} attendance records\n")
        
        # ============================================================
        # 7. CREATE ANNOUNCEMENTS
        # ============================================================
        print("📢 Creating announcements...")
        
        announcements_data = [
            {
                "_id": ObjectId(),
                "title": "Welcome to Grace Community Church!",
                "message": "Welcome to our church family! We are so glad you are here. If you are new, please stop by our welcome center after service to receive a gift and meet our team.",
                "imageUrl": None,
                "priority": "normal",
                "expiresAt": datetime.utcnow() + timedelta(days=365),
                "createdBy": str(person_ids[0]),
                "isActive": True,
                "createdAt": datetime.utcnow() - timedelta(days=30)
            },
            {
                "_id": ObjectId(),
                "title": "Service Time Change - Starting Next Month",
                "message": "Please note that starting next month, our Sunday morning service will begin at 9:00 AM instead of 10:00 AM. Evening service remains at 6:00 PM.",
                "imageUrl": None,
                "priority": "important",
                "expiresAt": datetime.utcnow() + timedelta(days=30),
                "createdBy": str(person_ids[0]),
                "isActive": True,
                "createdAt": datetime.utcnow() - timedelta(days=7)
            },
            {
                "_id": ObjectId(),
                "title": "Urgent: Volunteers Needed for Food Drive",
                "message": "We urgently need volunteers to help sort and distribute donations for our community food drive. Please sign up at the church office or contact James Johnson.",
                "imageUrl": None,
                "priority": "urgent",
                "expiresAt": datetime.utcnow() + timedelta(days=14),
                "createdBy": str(person_ids[0]),
                "isActive": True,
                "createdAt": datetime.utcnow() - timedelta(days=2)
            },
            {
                "_id": ObjectId(),
                "title": "Youth Summer Camp Registration Open",
                "message": "Registration is now open for our annual Youth Summer Camp at Lake Springfield! Space is limited to 50 campers. Early bird discount available until the end of the month.",
                "imageUrl": None,
                "priority": "important",
                "expiresAt": datetime.utcnow() + timedelta(days=21),
                "createdBy": str(person_ids[0]),
                "isActive": True,
                "createdAt": datetime.utcnow() - timedelta(days=5)
            },
            {
                "_id": ObjectId(),
                "title": "Building Maintenance Notice",
                "message": "The fellowship hall will be closed for renovations from February 25-28. All meetings during this time will be held in the main sanctuary.",
                "imageUrl": None,
                "priority": "normal",
                "expiresAt": datetime.utcnow() + timedelta(days=10),
                "createdBy": str(person_ids[0]),
                "isActive": True,
                "createdAt": datetime.utcnow()
            },
            # Expired announcement
            {
                "_id": ObjectId(),
                "title": "Christmas Service Schedule (Expired)",
                "message": "Join us for our special Christmas Eve service at 7:00 PM and Christmas Day service at 10:00 AM.",
                "imageUrl": None,
                "priority": "important",
                "expiresAt": datetime.utcnow() - timedelta(days=60),
                "createdBy": str(person_ids[0]),
                "isActive": False,
                "createdAt": datetime.utcnow() - timedelta(days=90)
            }
        ]
        
        await db.announcements.insert_many(announcements_data)
        print(f"  ✓ Created {len(announcements_data)} announcements\n")
        
        # ============================================================
        # 8. CREATE TASKS
        # ============================================================
        print("📋 Creating tasks...")
        
        tasks_data = [
            # Task assigned to person - open
            {
                "_id": ObjectId(),
                "title": "Update Church Website",
                "description": "Update the events calendar and add photos from last Sunday's service to the church website.",
                "status": "open",
                "priority": "medium",
                "assignedToId": str(person_ids[0]),
                "assignedToType": "person",
                "dueDate": today + timedelta(days=5),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Task assigned to group - in progress
            {
                "_id": ObjectId(),
                "title": "Prepare Sunday Worship Music",
                "description": "Select and practice hymns and worship songs for the upcoming Sunday service. Coordinate with the worship team.",
                "status": "in-progress",
                "priority": "high",
                "assignedToId": str(group_ids[0]),  # Choir
                "assignedToType": "group",
                "dueDate": today + timedelta(days=3),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow() - timedelta(days=2),
                "updatedAt": datetime.utcnow()
            },
            # Task assigned to user (Mary) - open
            {
                "_id": ObjectId(),
                "title": "Plan Women's Brunch Menu",
                "description": "Create menu and shopping list for the upcoming women's fellowship brunch.",
                "status": "open",
                "priority": "medium",
                "assignedToId": str(person_ids[1]),  # Mary Smith
                "assignedToType": "person",
                "dueDate": today + timedelta(days=10),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Task assigned to person - completed
            {
                "_id": ObjectId(),
                "title": "Set Up Fellowship Hall",
                "description": "Arrange tables and chairs in fellowship hall for the potluck dinner.",
                "status": "completed",
                "priority": "low",
                "assignedToId": str(person_ids[3]),  # James Johnson
                "assignedToType": "person",
                "dueDate": today - timedelta(days=3),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow() - timedelta(days=10),
                "updatedAt": datetime.utcnow() - timedelta(days=3)
            },
            # Task assigned to youth group
            {
                "_id": ObjectId(),
                "title": "Plan Summer Camp Activities",
                "description": "Create detailed activity schedule for the upcoming youth summer camp, including team-building exercises, sports, and devotional sessions.",
                "status": "in-progress",
                "priority": "high",
                "assignedToId": str(group_ids[2]),  # Youth Group
                "assignedToType": "group",
                "dueDate": today + timedelta(days=20),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow() - timedelta(days=5),
                "updatedAt": datetime.utcnow()
            },
            # Urgent task
            {
                "_id": ObjectId(),
                "title": "Order Sunday School Materials",
                "description": "Order curriculum materials for the children's Sunday school. Current supplies running low.",
                "status": "open",
                "priority": "high",
                "assignedToId": str(person_ids[4]),  # Sarah Davis
                "assignedToType": "person",
                "dueDate": today + timedelta(days=2),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            # Cancelled task
            {
                "_id": ObjectId(),
                "title": "Organize Outdoor Picnic",
                "description": "Coordinate volunteers and supplies for the church picnic.",
                "status": "cancelled",
                "priority": "medium",
                "assignedToId": str(group_ids[4]),  # Bible Study
                "assignedToType": "group",
                "dueDate": today + timedelta(days=7),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow() - timedelta(days=7),
                "updatedAt": datetime.utcnow()
            },
            # Task for Mary
            {
                "_id": ObjectId(),
                "title": "Coordinate Choir Rehearsal",
                "description": "Schedule extra choir rehearsal for the Easter special performance. Contact all choir members.",
                "status": "open",
                "priority": "medium",
                "assignedToId": str(person_ids[1]),  # Mary Smith
                "assignedToType": "person",
                "dueDate": today + timedelta(days=7),
                "createdBy": str(person_ids[0]),
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        await db.tasks.insert_many(tasks_data)
        print(f"  ✓ Created {len(tasks_data)} tasks\n")
        
        # ============================================================
        # 9. CREATE BLESSING REQUESTS
        # ============================================================
        print("🙏 Creating blessing requests...")
        
        blessing_requests_data = [
            # Pending request from regular user (Mary)
            {
                "_id": ObjectId(),
                "personId": person_ids[1],  # Mary Smith
                "requestMessage": "Please pray for my mother who is undergoing surgery next week. We need strength and guidance during this difficult time.",
                "requestImageUrl": None,
                "status": "pending",
                "adminReply": None,
                "adminReplyImageUrl": None,
                "repliedBy": None,
                "repliedAt": None,
                "createdAt": datetime.utcnow() - timedelta(days=1),
                "updatedAt": datetime.utcnow() - timedelta(days=1)
            },
            # Replied request
            {
                "_id": ObjectId(),
                "personId": person_ids[3],  # James Johnson
                "requestMessage": "Thankful for the job interview I had yesterday. Please pray that I receive good news.",
                "requestImageUrl": None,
                "status": "replied",
                "adminReply": "Dear James, we are praying for you! May God's will be done and may He give you peace during this waiting period. Trust in His perfect timing. - Pastor John",
                "adminReplyImageUrl": None,
                "repliedBy": person_ids[0],
                "repliedAt": datetime.utcnow() - timedelta(days=2),
                "createdAt": datetime.utcnow() - timedelta(days=5),
                "updatedAt": datetime.utcnow() - timedelta(days=2)
            },
            # Completed request
            {
                "_id": ObjectId(),
                "personId": person_ids[4],  # Sarah Davis
                "requestMessage": "Praise the Lord! My husband got promoted at work. Thank you all for your prayers.",
                "requestImageUrl": None,
                "status": "completed",
                "adminReply": "Congratulations to your family, Sarah! God is good! We rejoice with you in this blessing. - Pastor John",
                "adminReplyImageUrl": None,
                "repliedBy": person_ids[0],
                "repliedAt": datetime.utcnow() - timedelta(days=10),
                "createdAt": datetime.utcnow() - timedelta(days=14),
                "updatedAt": datetime.utcnow() - timedelta(days=10)
            },
            # Pending request from new member
            {
                "_id": ObjectId(),
                "personId": person_ids[7],  # Robert Wilson
                "requestMessage": "I am new to the church and looking for guidance as I start this new chapter in my spiritual journey. Please pray for direction.",
                "requestImageUrl": None,
                "status": "pending",
                "adminReply": None,
                "adminReplyImageUrl": None,
                "repliedBy": None,
                "repliedAt": None,
                "createdAt": datetime.utcnow() - timedelta(hours=12),
                "updatedAt": datetime.utcnow() - timedelta(hours=12)
            },
            # Another pending request
            {
                "_id": ObjectId(),
                "personId": person_ids[8],  # Jennifer Brown
                "requestMessage": "Asking for prayers for my children as they adjust to their new school. It has been a challenging transition for our family.",
                "requestImageUrl": None,
                "status": "pending",
                "adminReply": None,
                "adminReplyImageUrl": None,
                "repliedBy": None,
                "repliedAt": None,
                "createdAt": datetime.utcnow() - timedelta(days=3),
                "updatedAt": datetime.utcnow() - timedelta(days=3)
            }
        ]
        
        await db.blessing_requests.insert_many(blessing_requests_data)
        print(f"  ✓ Created {len(blessing_requests_data)} blessing requests\n")
        
        # ============================================================
        # 10. CREATE SETTINGS
        # ============================================================
        print("⚙️  Creating church settings...")
        
        settings_data = {
            "_id": ObjectId(),
            "churchName": "Grace Community Church",
            "contactEmail": "info@gracechurch.org",
            "phone": "(217) 555-0100",
            "website": "https://gracechurch.org",
            "address": "100 Church Street, Springfield, IL 62701",
            "serviceTimes": [
                {
                    "name": "Sunday Morning Service",
                    "day": "Sunday",
                    "startTime": "09:00",
                    "endTime": "11:00"
                },
                {
                    "name": "Sunday Evening Service",
                    "day": "Sunday",
                    "startTime": "18:00",
                    "endTime": "19:30"
                },
                {
                    "name": "Wednesday Bible Study",
                    "day": "Wednesday",
                    "startTime": "19:00",
                    "endTime": "20:30"
                },
                {
                    "name": "Friday Youth Night",
                    "day": "Friday",
                    "startTime": "18:30",
                    "endTime": "21:00"
                }
            ],
            "notificationSettings": {
                "newBlessingRequests": True,
                "eventRSVPs": True,
                "taskAssignments": True,
                "weeklySummary": True
            },
            "updatedAt": datetime.utcnow()
        }
        
        await db.settings.insert_one(settings_data)
        print(f"  ✓ Created church settings\n")
        
        # ============================================================
        # PRINT SUMMARY
        # ============================================================
        print("=" * 70)
        print("✅ COMPREHENSIVE DATA SEEDING COMPLETED SUCCESSFULLY!")
        print("=" * 70)
        
        print("\n📊 DATA SUMMARY:")
        print("-" * 40)
        print(f"  • Users:              3")
        print(f"  • People:             {len(people_data)}")
        print(f"  • Households:         {len(households_data)}")
        print(f"  • Groups:             {len(groups_data)}")
        print(f"  • Events:             {len(events_data)}")
        print(f"  • Attendance Records: {len(attendance_data)}")
        print(f"  • Announcements:      {len(announcements_data)}")
        print(f"  • Tasks:              {len(tasks_data)}")
        print(f"  • Blessing Requests:  {len(blessing_requests_data)}")
        print(f"  • Settings:           1")
        
        print("\n🔐 LOGIN CREDENTIALS:")
        print("-" * 40)
        print("  ADMIN:")
        print("    Email:    admin@church.com")
        print("    Password: Admin@123")
        print("    Person:   John Smith (Pastor)")
        print("")
        print("  USER 1:")
        print("    Email:    user@church.com")
        print("    Password: User@123")
        print("    Person:   Mary Smith (John's wife)")
        print("")
        print("  USER 2:")
        print("    Email:    sarah.davis@church.com")
        print("    Password: User@123")
        print("    Person:   Sarah Davis")
        
        print("\n📝 FEATURES TO TEST:")
        print("-" * 40)
        print("  ✓ Admin login/dashboard")
        print("  ✓ User login/dashboard")
        print("  ✓ People management (CRUD)")
        print("  ✓ Household management & family tree")
        print("  ✓ Groups with members and leaders")
        print("  ✓ Events (public, private, group events)")
        print("  ✓ Event RSVP functionality")
        print("  ✓ Attendance tracking")
        print("  ✓ Announcements with priorities")
        print("  ✓ Tasks assigned to people/groups")
        print("  ✓ Blessing requests (pending/replied/completed)")
        print("  ✓ Church settings management")
        
        print("\n📋 SAMPLE DATA HIGHLIGHTS:")
        print("-" * 40)
        print("  • Smith Family: 3 members (John, Mary, David)")
        print("  • Davis Family: 3 members (Sarah, Michael, Emma)")
        print("  • 5 groups: Choir, Women's Ministry, Youth, Children, Bible Study")
        print("  • 8 events including upcoming, ongoing, completed, cancelled")
        print("  • 3 pending blessing requests for admin to respond")
        print("  • Multiple tasks in various statuses")
        
        print("\n" + "=" * 70 + "\n")
        
    except Exception as e:
        print(f"\n❌ Error during data seeding: {e}")
        import traceback
        traceback.print_exc()
    finally:
        client.close()
        print("Database connection closed.")

if __name__ == "__main__":
    asyncio.run(seed_data())
