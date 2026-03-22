"""
Script to seed comprehensive test data for Church Management System
Usage: python seed_test_data.py
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings
from bson import ObjectId
from datetime import datetime, timedelta

async def seed_data():
    # Connect to MongoDB
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    
    try:
        print("🌱 Starting data seeding...\n")
        
        # Get or create the admin and user records
        admin_user = await db.users.find_one({"email": "admin@church.com"})
        user_obj = await db.users.find_one({"email": "user@church.com"})
        
        admin_id = str(admin_user["_id"]) if admin_user else None
        user_id = str(user_obj["_id"]) if user_obj else None
        
        # Create People
        print("📝 Creating people...")
        people_data = [
            {
                "_id": ObjectId(),
                "firstName": "John",
                "lastName": "Smith",
                "middleName": "Michael",
                "email": "john.smith@church.com",
                "phone": "555-0101",
                "mobilePhone": "555-1001",
                "birthDate": datetime(1980, 5, 15),
                "gender": "male",
                "maritalStatus": "married",
                "role": "head",
                "address": {
                    "street": "123 Main St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "joinDate": datetime(2020, 1, 10),
                "isActive": True,
                "groups": [],
                "notes": "Church member since 2020"
            },
            {
                "_id": ObjectId(),
                "firstName": "Mary",
                "lastName": "Smith",
                "middleName": "Jane",
                "email": "mary.smith@church.com",
                "phone": "555-0102",
                "mobilePhone": "555-1002",
                "birthDate": datetime(1982, 3, 20),
                "gender": "female",
                "maritalStatus": "married",
                "role": "spouse",
                "address": {
                    "street": "123 Main St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "joinDate": datetime(2020, 1, 10),
                "isActive": True,
                "groups": [],
                "notes": "Choir member"
            },
            {
                "_id": ObjectId(),
                "firstName": "James",
                "lastName": "Johnson",
                "email": "james.johnson@church.com",
                "phone": "555-0103",
                "mobilePhone": "555-1003",
                "birthDate": datetime(1975, 7, 25),
                "gender": "male",
                "maritalStatus": "single",
                "role": "head",
                "address": {
                    "street": "456 Oak Ave",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62702"
                },
                "joinDate": datetime(2019, 6, 15),
                "isActive": True,
                "groups": [],
                "notes": "Volunteer coordinator"
            },
            {
                "_id": ObjectId(),
                "firstName": "Sarah",
                "lastName": "Davis",
                "email": "sarah.davis@church.com",
                "phone": "555-0104",
                "mobilePhone": "555-1004",
                "birthDate": datetime(1988, 11, 30),
                "gender": "female",
                "maritalStatus": "married",
                "role": "head",
                "address": {
                    "street": "789 Elm St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "joinDate": datetime(2021, 3, 20),
                "isActive": True,
                "groups": [],
                "notes": "Children's ministry leader"
            },
            {
                "_id": ObjectId(),
                "firstName": "Michael",
                "lastName": "Davis",
                "email": "michael.davis@church.com",
                "phone": "555-0105",
                "mobilePhone": "555-1005",
                "birthDate": datetime(1985, 8, 10),
                "gender": "male",
                "maritalStatus": "married",
                "role": "spouse",
                "address": {
                    "street": "789 Elm St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "joinDate": datetime(2021, 3, 20),
                "isActive": True,
                "groups": [],
                "notes": "Youth group leader"
            },
            {
                "_id": ObjectId(),
                "firstName": "Emma",
                "lastName": "Wilson",
                "email": "emma.wilson@church.com",
                "phone": "555-0106",
                "mobilePhone": "555-1006",
                "birthDate": datetime(1992, 2, 14),
                "gender": "female",
                "maritalStatus": "single",
                "role": "head",
                "address": {
                    "street": "321 Pine Rd",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62704"
                },
                "joinDate": datetime(2022, 9, 1),
                "isActive": True,
                "groups": [],
                "notes": "New member, very active"
            }
        ]
        
        inserted_people = await db.people.insert_many(people_data)
        people_ids = [str(id) for id in inserted_people.inserted_ids]
        print(f"  ✓ Created {len(people_ids)} people\n")
        
        # Create Households
        print("🏠 Creating households...")
        households_data = [
            {
                "_id": ObjectId(),
                "name": "Smith Family",
                "address": {
                    "street": "123 Main St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62701"
                },
                "phone": "555-0101",
                "email": "smith.family@church.com",
                "headOfHousehold": people_ids[0],
                "memberIds": [people_ids[0], people_ids[1]],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "name": "Johnson Family",
                "address": {
                    "street": "456 Oak Ave",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62702"
                },
                "phone": "555-0103",
                "email": "johnson.family@church.com",
                "headOfHousehold": people_ids[2],
                "memberIds": [people_ids[2]],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "name": "Davis Family",
                "address": {
                    "street": "789 Elm St",
                    "city": "Springfield",
                    "state": "IL",
                    "zip": "62703"
                },
                "phone": "555-0104",
                "email": "davis.family@church.com",
                "headOfHousehold": people_ids[3],
                "memberIds": [people_ids[3], people_ids[4]],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        inserted_households = await db.households.insert_many(households_data)
        household_ids = [str(id) for id in inserted_households.inserted_ids]
        print(f"  ✓ Created {len(household_ids)} households\n")
        
        # Create Groups
        print("👥 Creating groups...")
        groups_data = [
            {
                "_id": ObjectId(),
                "name": "Choir",
                "description": "Church choir for worship and special events",
                "category": "music",
                "leaderId": people_ids[1],
                "memberIds": [people_ids[0], people_ids[1]],
                "trackAttendance": True,
                "tags": ["music", "worship"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "name": "Youth Group",
                "description": "Youth group for ages 13-18",
                "category": "youth",
                "leaderId": people_ids[4],
                "memberIds": [people_ids[3], people_ids[4]],
                "trackAttendance": True,
                "tags": ["youth", "outreach"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "name": "Bible Study",
                "description": "Weekly Bible study and discussion group",
                "category": "spiritual",
                "leaderId": people_ids[2],
                "memberIds": [people_ids[0], people_ids[2], people_ids[5]],
                "trackAttendance": True,
                "tags": ["bible", "study"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "name": "Volunteers",
                "description": "Community volunteers and service team",
                "category": "service",
                "leaderId": people_ids[2],
                "memberIds": [people_ids[0], people_ids[2], people_ids[3], people_ids[5]],
                "trackAttendance": True,
                "tags": ["volunteer", "service"],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        inserted_groups = await db.groups.insert_many(groups_data)
        group_ids = [str(id) for id in inserted_groups.inserted_ids]
        print(f"  ✓ Created {len(group_ids)} groups\n")
        
        # Update people with group assignments
        for i, person_id in enumerate(people_ids):
            groups_for_person = []
            if i in [0, 1]:
                groups_for_person.append(group_ids[0])  # Choir
            if i in [3, 4]:
                groups_for_person.append(group_ids[1])  # Youth Group
            if i in [0, 2, 5]:
                groups_for_person.append(group_ids[2])  # Bible Study
            if i in [0, 2, 3, 5]:
                groups_for_person.append(group_ids[3])  # Volunteers
            
            await db.people.update_one(
                {"_id": ObjectId(person_id) if isinstance(person_id, str) else person_id},
                {"$set": {"groups": groups_for_person}}
            )
        
        # Create Events
        print("📅 Creating events...")
        today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        events_data = [
            {
                "_id": ObjectId(),
                "title": "Sunday Service",
                "description": "Regular Sunday worship service",
                "startDate": today + timedelta(days=7),
                "endDate": today + timedelta(days=7),
                "startTime": "09:00",
                "endTime": "10:30",
                "location": {
                    "name": "Main Sanctuary",
                    "address": "123 Church St",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "worship",
                "capacity": 500,
                "isPublic": True,
                "requiresRSVP": False,
                "status": "upcoming",
                "createdBy": admin_id,
                "attendeeIds": people_ids[:4],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Choir Practice",
                "description": "Weekly choir practice session",
                "startDate": today + timedelta(days=3),
                "endDate": today + timedelta(days=3),
                "startTime": "18:00",
                "endTime": "19:30",
                "location": {
                    "name": "Music Room",
                    "address": "123 Church St",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "music",
                "capacity": 50,
                "isPublic": False,
                "requiresRSVP": True,
                "groupId": group_ids[0],
                "status": "upcoming",
                "createdBy": admin_id,
                "attendeeIds": people_ids[:2],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Youth Outing",
                "description": "Youth group outing and bonding activity",
                "startDate": today + timedelta(days=14),
                "endDate": today + timedelta(days=14),
                "startTime": "14:00",
                "endTime": "18:00",
                "location": {
                    "name": "City Park",
                    "address": "Park Ave",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "youth",
                "capacity": 30,
                "isPublic": True,
                "requiresRSVP": True,
                "groupId": group_ids[1],
                "status": "upcoming",
                "createdBy": admin_id,
                "attendeeIds": people_ids[3:5],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Bible Study Session",
                "description": "Weekly Bible study and spiritual discussion",
                "startDate": today + timedelta(days=5),
                "endDate": today + timedelta(days=5),
                "startTime": "19:00",
                "endTime": "20:30",
                "location": {
                    "name": "Fellowship Hall",
                    "address": "123 Church St",
                    "city": "Springfield",
                    "state": "IL"
                },
                "category": "spiritual",
                "capacity": 50,
                "isPublic": False,
                "requiresRSVP": False,
                "groupId": group_ids[2],
                "status": "upcoming",
                "createdBy": admin_id,
                "attendeeIds": people_ids[0:3] + [people_ids[5]],
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        inserted_events = await db.events.insert_many(events_data)
        event_ids = [str(id) for id in inserted_events.inserted_ids]
        print(f"  ✓ Created {len(event_ids)} events\n")
        
        # Create Attendance Records
        print("✅ Creating attendance records...")
        attendance_data = []
        for event_id_idx, event_id in enumerate(event_ids[:2]):  # Add attendance for first 2 events
            event = events_data[event_id_idx]
            for attendee_id in event["attendeeIds"]:
                attendance_data.append({
                    "_id": ObjectId(),
                    "personId": attendee_id,
                    "eventId": event_id,
                    "checkInTime": datetime.utcnow() - timedelta(hours=1),
                    "checkOutTime": datetime.utcnow(),
                    "notes": "Present",
                    "createdAt": datetime.utcnow()
                })
        
        if attendance_data:
            await db.attendance.insert_many(attendance_data)
            print(f"  ✓ Created {len(attendance_data)} attendance records\n")
        
        # Create Announcements
        print("📢 Creating announcements...")
        announcements_data = [
            {
                "_id": ObjectId(),
                "title": "Welcome to Our Church",
                "message": "Welcome to our church community! We are excited to have you here.",
                "priority": "normal",
                "createdBy": admin_id,
                "isActive": True,
                "createdAt": datetime.utcnow(),
                "expiresAt": datetime.utcnow() + timedelta(days=30)
            },
            {
                "_id": ObjectId(),
                "title": "Important: Service Time Change",
                "message": "Sunday service time has been moved to 9:00 AM starting next week.",
                "priority": "important",
                "createdBy": admin_id,
                "isActive": True,
                "createdAt": datetime.utcnow(),
                "expiresAt": datetime.utcnow() + timedelta(days=14)
            },
            {
                "_id": ObjectId(),
                "title": "Community Service Day",
                "message": "Join us for a community service day this Saturday. Meet at 8:00 AM.",
                "priority": "normal",
                "createdBy": admin_id,
                "isActive": True,
                "createdAt": datetime.utcnow(),
                "expiresAt": datetime.utcnow() + timedelta(days=7)
            },
            {
                "_id": ObjectId(),
                "title": "Summer Camp Registration",
                "message": "Youth summer camp registration is now open. Limited spots available!",
                "priority": "urgent",
                "createdBy": admin_id,
                "isActive": True,
                "createdAt": datetime.utcnow(),
                "expiresAt": datetime.utcnow() + timedelta(days=21)
            }
        ]
        
        inserted_announcements = await db.announcements.insert_many(announcements_data)
        announcement_ids = [str(id) for id in inserted_announcements.inserted_ids]
        print(f"  ✓ Created {len(announcement_ids)} announcements\n")
        
        # Create Tasks
        print("📋 Creating tasks...")
        tasks_data = [
            {
                "_id": ObjectId(),
                "title": "Prepare Sunday Service",
                "description": "Prepare music and hymns for Sunday service",
                "status": "in-progress",
                "priority": "high",
                "assignedToId": group_ids[0],
                "assignedToType": "group",
                "dueDate": today + timedelta(days=6),
                "createdBy": admin_id,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Update Church Website",
                "description": "Update upcoming events on the church website",
                "status": "open",
                "priority": "medium",
                "assignedToId": people_ids[0],
                "assignedToType": "person",
                "dueDate": today + timedelta(days=3),
                "createdBy": admin_id,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Schedule Youth Group Meeting",
                "description": "Schedule the next youth group meeting",
                "status": "open",
                "priority": "medium",
                "assignedToId": people_ids[4],
                "assignedToType": "person",
                "dueDate": today + timedelta(days=2),
                "createdBy": admin_id,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            },
            {
                "_id": ObjectId(),
                "title": "Clean Fellowship Hall",
                "description": "Prepare fellowship hall for upcoming events",
                "status": "completed",
                "priority": "low",
                "assignedToId": group_ids[3],
                "assignedToType": "group",
                "dueDate": today + timedelta(days=1),
                "createdBy": admin_id,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow()
            }
        ]
        
        inserted_tasks = await db.tasks.insert_many(tasks_data)
        task_ids = [str(id) for id in inserted_tasks.inserted_ids]
        print(f"  ✓ Created {len(task_ids)} tasks\n")
        
        # Create Blessings (if collection exists)
        print("🙏 Creating blessings...")
        try:
            blessings_data = [
                {
                    "_id": ObjectId(),
                    "personId": people_ids[0],
                    "title": "Safe Travel",
                    "description": "Blessed with safe travel home",
                    "date": today,
                    "createdAt": datetime.utcnow(),
                    "updatedAt": datetime.utcnow()
                },
                {
                    "_id": ObjectId(),
                    "personId": people_ids[1],
                    "title": "Good Health",
                    "description": "Praised be God for good health",
                    "date": today - timedelta(days=2),
                    "createdAt": datetime.utcnow(),
                    "updatedAt": datetime.utcnow()
                },
                {
                    "_id": ObjectId(),
                    "personId": people_ids[3],
                    "title": "New Job",
                    "description": "Blessed with a wonderful new job opportunity",
                    "date": today - timedelta(days=1),
                    "createdAt": datetime.utcnow(),
                    "updatedAt": datetime.utcnow()
                }
            ]
            
            inserted_blessings = await db.blessings.insert_many(blessings_data)
            print(f"  ✓ Created {len(inserted_blessings.inserted_ids)} blessings\n")
        except Exception as e:
            print(f"  ⚠ Note: Blessings not created (may not be implemented yet)\n")
        
        # Print Summary
        print("=" * 60)
        print("✅ DATA SEEDING COMPLETED SUCCESSFULLY!")
        print("=" * 60)
        print(f"\n📊 Summary:")
        print(f"  • People: {len(people_ids)}")
        print(f"  • Households: {len(household_ids)}")
        print(f"  • Groups: {len(group_ids)}")
        print(f"  • Events: {len(event_ids)}")
        print(f"  • Attendance Records: {len(attendance_data)}")
        print(f"  • Announcements: {len(announcement_ids)}")
        print(f"  • Tasks: {len(task_ids)}")
        print(f"\n🔐 Login Credentials:")
        print(f"  Admin: admin@church.com / Admin@123")
        print(f"  User: user@church.com / User@123")
        print(f"\n📖 Test Data Sample:")
        print(f"  • Smith Family (Household): John & Mary Smith")
        print(f"  • Choir Group: Led by Mary Smith")
        print(f"  • Youth Group: Led by Michael Davis")
        print(f"  • Next Sunday Service: {(today + timedelta(days=7)).strftime('%B %d, %Y')} at 9:00 AM")
        print("=" * 60 + "\n")
        
    except Exception as e:
        print(f"❌ Error during data seeding: {e}")
        import traceback
        traceback.print_exc()
    finally:
        client.close()

if __name__ == "__main__":
    asyncio.run(seed_data())
