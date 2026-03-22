import asyncio
import sys
import os
from pathlib import Path
from datetime import datetime
from bson import ObjectId

sys.path.append(str(Path(__file__).parent.parent))

from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings
import bcrypt

people_data = [
    {"id": "p-001", "firstName": "Robert", "lastName": "Johnson", "email": "robert.johnson@email.com", "phone": "(217) 555-1001", "birthDate": "1975-03-15", "gender": "male", "maritalStatus": "married", "householdId": "hh-001", "role": "head", "groups": ["general", "mens-ministry", "worship-team"], "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "joinDate": "2022-01-15", "isActive": True},
    {"id": "p-002", "firstName": "Sarah", "lastName": "Johnson", "email": "sarah.johnson@email.com", "phone": "(217) 555-1002", "birthDate": "1978-07-22", "gender": "female", "maritalStatus": "married", "householdId": "hh-001", "role": "spouse", "groups": ["general", "womens-ministry", "prayer-team"], "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "joinDate": "2022-01-15", "isActive": True},
    {"id": "p-003", "firstName": "Michael", "lastName": "Johnson", "email": "michael.johnson@email.com", "phone": "(217) 555-1003", "birthDate": "2000-11-08", "gender": "male", "maritalStatus": "single", "householdId": "hh-001", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "joinDate": "2022-01-15", "isActive": True},
    {"id": "p-004", "firstName": "Emily", "lastName": "Johnson", "email": "emily.johnson@email.com", "phone": "(217) 555-1004", "birthDate": "2005-04-30", "gender": "female", "maritalStatus": "single", "householdId": "hh-001", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "joinDate": "2022-01-15", "isActive": True},
    {"id": "p-005", "firstName": "James", "lastName": "Johnson", "email": "james.johnson@email.com", "phone": "(217) 555-1005", "birthDate": "2010-09-12", "gender": "male", "maritalStatus": "single", "householdId": "hh-001", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "joinDate": "2022-01-15", "isActive": True},
    {"id": "p-006", "firstName": "David", "lastName": "Williams", "email": "david.williams@email.com", "phone": "(217) 555-1006", "birthDate": "1968-06-20", "gender": "male", "maritalStatus": "married", "householdId": "hh-002", "role": "head", "groups": ["general", "mens-ministry", "deacons"], "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "joinDate": "2021-06-20", "isActive": True},
    {"id": "p-007", "firstName": "Linda", "lastName": "Williams", "email": "linda.williams@email.com", "phone": "(217) 555-1007", "birthDate": "1970-12-05", "gender": "female", "maritalStatus": "married", "householdId": "hh-002", "role": "spouse", "groups": ["general", "womens-ministry", "hospitality"], "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "joinDate": "2021-06-20", "isActive": True},
    {"id": "p-008", "firstName": "Christopher", "lastName": "Williams", "email": "chris.williams@email.com", "phone": "(217) 555-1008", "birthDate": "1995-08-17", "gender": "male", "maritalStatus": "single", "householdId": "hh-002", "role": "child", "groups": ["general", "worship-team"], "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "joinDate": "2021-06-20", "isActive": True},
    {"id": "p-009", "firstName": "Jessica", "lastName": "Williams", "email": "jessica.williams@email.com", "phone": "(217) 555-1009", "birthDate": "1998-02-28", "gender": "female", "maritalStatus": "single", "householdId": "hh-002", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "joinDate": "2021-06-20", "isActive": True},
    {"id": "p-010", "firstName": "William", "lastName": "Williams", "nickName": "Billy", "email": "billy.williams@email.com", "phone": "(217) 555-1010", "birthDate": "2012-05-14", "gender": "male", "maritalStatus": "single", "householdId": "hh-002", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "joinDate": "2021-06-20", "isActive": True},
    {"id": "p-011", "firstName": "Carlos", "lastName": "Martinez", "email": "carlos.martinez@email.com", "phone": "(217) 555-1011", "birthDate": "1972-09-10", "gender": "male", "maritalStatus": "married", "householdId": "hh-003", "role": "head", "groups": ["general", "mens-ministry", "outreach"], "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "joinDate": "2020-09-10", "isActive": True},
    {"id": "p-012", "firstName": "Maria", "lastName": "Martinez", "email": "maria.martinez@email.com", "phone": "(217) 555-1012", "birthDate": "1974-03-25", "gender": "female", "maritalStatus": "married", "householdId": "hh-003", "role": "spouse", "groups": ["general", "womens-ministry", "prayer-team"], "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "joinDate": "2020-09-10", "isActive": True},
    {"id": "p-013", "firstName": "Antonio", "lastName": "Martinez", "email": "antonio.martinez@email.com", "phone": "(217) 555-1013", "birthDate": "1999-07-18", "gender": "male", "maritalStatus": "single", "householdId": "hh-003", "role": "child", "groups": ["general", "youth-ministry", "media-team"], "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "joinDate": "2020-09-10", "isActive": True},
    {"id": "p-014", "firstName": "Sofia", "lastName": "Martinez", "email": "sofia.martinez@email.com", "phone": "(217) 555-1014", "birthDate": "2003-11-02", "gender": "female", "maritalStatus": "single", "householdId": "hh-003", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "joinDate": "2020-09-10", "isActive": True},
    {"id": "p-015", "firstName": "Elena", "lastName": "Martinez", "email": "elena.martinez@email.com", "phone": "(217) 555-1015", "birthDate": "2008-06-30", "gender": "female", "maritalStatus": "single", "householdId": "hh-003", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "joinDate": "2020-09-10", "isActive": True},
    {"id": "p-016", "firstName": "Thomas", "lastName": "Thompson", "email": "thomas.thompson@email.com", "phone": "(217) 555-1016", "birthDate": "1965-03-25", "gender": "male", "maritalStatus": "married", "householdId": "hh-004", "role": "head", "groups": ["general", "mens-ministry", "elders"], "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "joinDate": "2019-03-25", "isActive": True},
    {"id": "p-017", "firstName": "Patricia", "lastName": "Thompson", "email": "patricia.thompson@email.com", "phone": "(217) 555-1017", "birthDate": "1967-08-14", "gender": "female", "maritalStatus": "married", "householdId": "hh-004", "role": "spouse", "groups": ["general", "womens-ministry", "hospitality"], "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "joinDate": "2019-03-25", "isActive": True},
    {"id": "p-018", "firstName": "Daniel", "lastName": "Thompson", "email": "daniel.thompson@email.com", "phone": "(217) 555-1018", "birthDate": "1992-12-08", "gender": "male", "maritalStatus": "married", "householdId": "hh-004", "role": "child", "groups": ["general", "young-adults"], "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "joinDate": "2019-03-25", "isActive": True},
    {"id": "p-019", "firstName": "Rachel", "lastName": "Thompson", "email": "rachel.thompson@email.com", "phone": "(217) 555-1019", "birthDate": "1994-05-21", "gender": "female", "maritalStatus": "married", "householdId": "hh-004", "role": "child", "groups": ["general", "young-adults", "worship-team"], "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "joinDate": "2019-03-25", "isActive": True},
    {"id": "p-020", "firstName": "George", "lastName": "Thompson", "email": "george.thompson@email.com", "phone": "(217) 555-1020", "birthDate": "1940-01-15", "gender": "male", "maritalStatus": "widowed", "householdId": "hh-004", "role": "parent", "groups": ["general", "seniors"], "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "joinDate": "2019-03-25", "isActive": True},
    {"id": "p-021", "firstName": "Miguel", "lastName": "Garcia", "email": "miguel.garcia@email.com", "phone": "(217) 555-1021", "birthDate": "1980-11-05", "gender": "male", "maritalStatus": "married", "householdId": "hh-005", "role": "head", "groups": ["general", "mens-ministry"], "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "joinDate": "2021-11-05", "isActive": True},
    {"id": "p-022", "firstName": "Isabella", "lastName": "Garcia", "email": "isabella.garcia@email.com", "phone": "(217) 555-1022", "birthDate": "1982-04-18", "gender": "female", "maritalStatus": "married", "householdId": "hh-005", "role": "spouse", "groups": ["general", "womens-ministry", "prayer-team"], "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "joinDate": "2021-11-05", "isActive": True},
    {"id": "p-023", "firstName": "Lucas", "lastName": "Garcia", "email": "lucas.garcia@email.com", "phone": "(217) 555-1023", "birthDate": "2006-09-22", "gender": "male", "maritalStatus": "single", "householdId": "hh-005", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "joinDate": "2021-11-05", "isActive": True},
    {"id": "p-024", "firstName": "Valentina", "lastName": "Garcia", "email": "valentina.garcia@email.com", "phone": "(217) 555-1024", "birthDate": "2010-02-14", "gender": "female", "maritalStatus": "single", "householdId": "hh-005", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "joinDate": "2021-11-05", "isActive": True},
    {"id": "p-025", "firstName": "Mateo", "lastName": "Garcia", "email": "mateo.garcia@email.com", "phone": "(217) 555-1025", "birthDate": "2015-07-08", "gender": "male", "maritalStatus": "single", "householdId": "hh-005", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "joinDate": "2021-11-05", "isActive": True},
    {"id": "p-026", "firstName": "Marcus", "lastName": "Brown", "email": "marcus.brown@email.com", "phone": "(217) 555-1026", "birthDate": "1971-07-18", "gender": "male", "maritalStatus": "married", "householdId": "hh-006", "role": "head", "groups": ["general", "mens-ministry", "deacons"], "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "joinDate": "2020-07-18", "isActive": True},
    {"id": "p-027", "firstName": "Angela", "lastName": "Brown", "email": "angela.brown@email.com", "phone": "(217) 555-1027", "birthDate": "1973-10-30", "gender": "female", "maritalStatus": "married", "householdId": "hh-006", "role": "spouse", "groups": ["general", "womens-ministry", "hospitality"], "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "joinDate": "2020-07-18", "isActive": True},
    {"id": "p-028", "firstName": "Jordan", "lastName": "Brown", "email": "jordan.brown@email.com", "phone": "(217) 555-1028", "birthDate": "1997-03-12", "gender": "male", "maritalStatus": "single", "householdId": "hh-006", "role": "child", "groups": ["general", "young-adults", "media-team"], "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "joinDate": "2020-07-18", "isActive": True},
    {"id": "p-029", "firstName": "Taylor", "lastName": "Brown", "email": "taylor.brown@email.com", "phone": "(217) 555-1029", "birthDate": "2001-08-25", "gender": "female", "maritalStatus": "single", "householdId": "hh-006", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "joinDate": "2020-07-18", "isActive": True},
    {"id": "p-030", "firstName": "Olivia", "lastName": "Brown", "email": "olivia.brown@email.com", "phone": "(217) 555-1030", "birthDate": "2008-12-03", "gender": "female", "maritalStatus": "single", "householdId": "hh-006", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "joinDate": "2020-07-18", "isActive": True},
    {"id": "p-031", "firstName": "Kevin", "lastName": "Davis", "email": "kevin.davis@email.com", "phone": "(217) 555-1031", "birthDate": "1978-04-30", "gender": "male", "maritalStatus": "married", "householdId": "hh-007", "role": "head", "groups": ["general", "mens-ministry", "worship-team"], "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "joinDate": "2022-04-30", "isActive": True},
    {"id": "p-032", "firstName": "Michelle", "lastName": "Davis", "email": "michelle.davis@email.com", "phone": "(217) 555-1032", "birthDate": "1980-09-15", "gender": "female", "maritalStatus": "married", "householdId": "hh-007", "role": "spouse", "groups": ["general", "womens-ministry"], "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "joinDate": "2022-04-30", "isActive": True},
    {"id": "p-033", "firstName": "Brandon", "lastName": "Davis", "email": "brandon.davis@email.com", "phone": "(217) 555-1033", "birthDate": "2004-01-20", "gender": "male", "maritalStatus": "single", "householdId": "hh-007", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "joinDate": "2022-04-30", "isActive": True},
    {"id": "p-034", "firstName": "Ashley", "lastName": "Davis", "email": "ashley.davis@email.com", "phone": "(217) 555-1034", "birthDate": "2007-06-08", "gender": "female", "maritalStatus": "single", "householdId": "hh-007", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "joinDate": "2022-04-30", "isActive": True},
    {"id": "p-035", "firstName": "Ethan", "lastName": "Davis", "email": "ethan.davis@email.com", "phone": "(217) 555-1035", "birthDate": "2012-11-25", "gender": "male", "maritalStatus": "single", "householdId": "hh-007", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "joinDate": "2022-04-30", "isActive": True},
    {"id": "p-036", "firstName": "Richard", "lastName": "Wilson", "email": "richard.wilson@email.com", "phone": "(217) 555-1036", "birthDate": "1963-12-01", "gender": "male", "maritalStatus": "married", "householdId": "hh-008", "role": "head", "groups": ["general", "mens-ministry", "elders"], "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "joinDate": "2019-12-01", "isActive": True},
    {"id": "p-037", "firstName": "Nancy", "lastName": "Wilson", "email": "nancy.wilson@email.com", "phone": "(217) 555-1037", "birthDate": "1965-05-18", "gender": "female", "maritalStatus": "married", "householdId": "hh-008", "role": "spouse", "groups": ["general", "womens-ministry", "prayer-team"], "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "joinDate": "2019-12-01", "isActive": True},
    {"id": "p-038", "firstName": "Steven", "lastName": "Wilson", "email": "steven.wilson@email.com", "phone": "(217) 555-1038", "birthDate": "1990-08-22", "gender": "male", "maritalStatus": "married", "householdId": "hh-008", "role": "child", "groups": ["general", "young-adults"], "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "joinDate": "2019-12-01", "isActive": True},
    {"id": "p-039", "firstName": "Jennifer", "lastName": "Wilson", "email": "jennifer.wilson@email.com", "phone": "(217) 555-1039", "birthDate": "1993-02-10", "gender": "female", "maritalStatus": "single", "householdId": "hh-008", "role": "child", "groups": ["general", "young-adults", "worship-team"], "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "joinDate": "2019-12-01", "isActive": True},
    {"id": "p-040", "firstName": "Mark", "lastName": "Wilson", "email": "mark.wilson@email.com", "phone": "(217) 555-1040", "birthDate": "1998-07-05", "gender": "male", "maritalStatus": "single", "householdId": "hh-008", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "joinDate": "2019-12-01", "isActive": True},
    {"id": "p-041", "firstName": "Eric", "lastName": "Anderson", "email": "eric.anderson@email.com", "phone": "(217) 555-1041", "birthDate": "1976-02-14", "gender": "male", "maritalStatus": "married", "householdId": "hh-009", "role": "head", "groups": ["general", "mens-ministry", "outreach"], "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "joinDate": "2021-02-14", "isActive": True},
    {"id": "p-042", "firstName": "Amanda", "lastName": "Anderson", "email": "amanda.anderson@email.com", "phone": "(217) 555-1042", "birthDate": "1978-06-28", "gender": "female", "maritalStatus": "married", "householdId": "hh-009", "role": "spouse", "groups": ["general", "womens-ministry", "hospitality"], "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "joinDate": "2021-02-14", "isActive": True},
    {"id": "p-043", "firstName": "Tyler", "lastName": "Anderson", "email": "tyler.anderson@email.com", "phone": "(217) 555-1043", "birthDate": "2002-10-15", "gender": "male", "maritalStatus": "single", "householdId": "hh-009", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "joinDate": "2021-02-14", "isActive": True},
    {"id": "p-044", "firstName": "Megan", "lastName": "Anderson", "email": "megan.anderson@email.com", "phone": "(217) 555-1044", "birthDate": "2005-03-22", "gender": "female", "maritalStatus": "single", "householdId": "hh-009", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "joinDate": "2021-02-14", "isActive": True},
    {"id": "p-045", "firstName": "Noah", "lastName": "Anderson", "email": "noah.anderson@email.com", "phone": "(217) 555-1045", "birthDate": "2011-09-08", "gender": "male", "maritalStatus": "single", "householdId": "hh-009", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "joinDate": "2021-02-14", "isActive": True},
    {"id": "p-046", "firstName": "Jason", "lastName": "Taylor", "email": "jason.taylor@email.com", "phone": "(217) 555-1046", "birthDate": "1969-08-22", "gender": "male", "maritalStatus": "married", "householdId": "hh-010", "role": "head", "groups": ["general", "mens-ministry", "deacons"], "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "joinDate": "2020-08-22", "isActive": True},
    {"id": "p-047", "firstName": "Stephanie", "lastName": "Taylor", "email": "stephanie.taylor@email.com", "phone": "(217) 555-1047", "birthDate": "1971-12-10", "gender": "female", "maritalStatus": "married", "householdId": "hh-010", "role": "spouse", "groups": ["general", "womens-ministry", "prayer-team"], "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "joinDate": "2020-08-22", "isActive": True},
    {"id": "p-048", "firstName": "Ryan", "lastName": "Taylor", "email": "ryan.taylor@email.com", "phone": "(217) 555-1048", "birthDate": "1996-04-05", "gender": "male", "maritalStatus": "single", "householdId": "hh-010", "role": "child", "groups": ["general", "young-adults", "media-team"], "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "joinDate": "2020-08-22", "isActive": True},
    {"id": "p-049", "firstName": "Lauren", "lastName": "Taylor", "email": "lauren.taylor@email.com", "phone": "(217) 555-1049", "birthDate": "1999-07-18", "gender": "female", "maritalStatus": "single", "householdId": "hh-010", "role": "child", "groups": ["general", "youth-ministry"], "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "joinDate": "2020-08-22", "isActive": True},
    {"id": "p-050", "firstName": "Samantha", "lastName": "Taylor", "email": "samantha.taylor@email.com", "phone": "(217) 555-1050", "birthDate": "2009-01-30", "gender": "female", "maritalStatus": "single", "householdId": "hh-010", "role": "child", "groups": ["general", "childrens-ministry"], "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "joinDate": "2020-08-22", "isActive": True}
]

households_data = [
    {"id": "hh-001", "name": "Johnson Family", "address": {"street": "123 Oak Street", "city": "Springfield", "state": "IL", "zip": "62701"}, "phone": "(217) 555-0101", "email": "johnson.family@email.com", "memberIds": ["p-001", "p-002", "p-003", "p-004", "p-005"], "headOfHousehold": "p-001", "createdAt": "2022-01-15"},
    {"id": "hh-002", "name": "Williams Family", "address": {"street": "456 Maple Avenue", "city": "Springfield", "state": "IL", "zip": "62702"}, "phone": "(217) 555-0102", "email": "williams.family@email.com", "memberIds": ["p-006", "p-007", "p-008", "p-009", "p-010"], "headOfHousehold": "p-006", "createdAt": "2021-06-20"},
    {"id": "hh-003", "name": "Martinez Family", "address": {"street": "789 Pine Road", "city": "Springfield", "state": "IL", "zip": "62703"}, "phone": "(217) 555-0103", "email": "martinez.family@email.com", "memberIds": ["p-011", "p-012", "p-013", "p-014", "p-015"], "headOfHousehold": "p-011", "createdAt": "2020-09-10"},
    {"id": "hh-004", "name": "Thompson Family", "address": {"street": "321 Elm Street", "city": "Springfield", "state": "IL", "zip": "62704"}, "phone": "(217) 555-0104", "email": "thompson.family@email.com", "memberIds": ["p-016", "p-017", "p-018", "p-019", "p-020"], "headOfHousehold": "p-016", "createdAt": "2019-03-25"},
    {"id": "hh-005", "name": "Garcia Family", "address": {"street": "654 Cedar Lane", "city": "Springfield", "state": "IL", "zip": "62705"}, "phone": "(217) 555-0105", "email": "garcia.family@email.com", "memberIds": ["p-021", "p-022", "p-023", "p-024", "p-025"], "headOfHousehold": "p-021", "createdAt": "2021-11-05"},
    {"id": "hh-006", "name": "Brown Family", "address": {"street": "987 Birch Drive", "city": "Springfield", "state": "IL", "zip": "62706"}, "phone": "(217) 555-0106", "email": "brown.family@email.com", "memberIds": ["p-026", "p-027", "p-028", "p-029", "p-030"], "headOfHousehold": "p-026", "createdAt": "2020-07-18"},
    {"id": "hh-007", "name": "Davis Family", "address": {"street": "147 Walnut Court", "city": "Springfield", "state": "IL", "zip": "62707"}, "phone": "(217) 555-0107", "email": "davis.family@email.com", "memberIds": ["p-031", "p-032", "p-033", "p-034", "p-035"], "headOfHousehold": "p-031", "createdAt": "2022-04-30"},
    {"id": "hh-008", "name": "Wilson Family", "address": {"street": "258 Spruce Way", "city": "Springfield", "state": "IL", "zip": "62708"}, "phone": "(217) 555-0108", "email": "wilson.family@email.com", "memberIds": ["p-036", "p-037", "p-038", "p-039", "p-040"], "headOfHousehold": "p-036", "createdAt": "2019-12-01"},
    {"id": "hh-009", "name": "Anderson Family", "address": {"street": "369 Ash Boulevard", "city": "Springfield", "state": "IL", "zip": "62709"}, "phone": "(217) 555-0109", "email": "anderson.family@email.com", "memberIds": ["p-041", "p-042", "p-043", "p-044", "p-045"], "headOfHousehold": "p-041", "createdAt": "2021-02-14"},
    {"id": "hh-010", "name": "Taylor Family", "address": {"street": "480 Hickory Lane", "city": "Springfield", "state": "IL", "zip": "62710"}, "phone": "(217) 555-0110", "email": "taylor.family@email.com", "memberIds": ["p-046", "p-047", "p-048", "p-049", "p-050"], "headOfHousehold": "p-046", "createdAt": "2020-08-22"}
]

groups_data = [
    {"id": "general", "name": "General", "description": "Default group for all church members", "category": "General", "memberCount": 50, "trackAttendance": True, "tags": ["all"], "createdAt": "2019-01-01"},
    {"id": "mens-ministry", "name": "Men's Ministry", "description": "Fellowship and discipleship for men", "category": "Ministry", "memberCount": 10, "leaderId": "p-016", "trackAttendance": True, "tags": ["men", "fellowship"], "createdAt": "2019-03-15"},
    {"id": "womens-ministry", "name": "Women's Ministry", "description": "Fellowship and discipleship for women", "category": "Ministry", "memberCount": 10, "leaderId": "p-017", "trackAttendance": True, "tags": ["women", "fellowship"], "createdAt": "2019-03-15"},
    {"id": "youth-ministry", "name": "Youth Ministry", "description": "Ministry for teenagers and young people", "category": "Ministry", "memberCount": 15, "leaderId": "p-013", "trackAttendance": True, "tags": ["youth", "teens"], "createdAt": "2019-06-01"},
    {"id": "childrens-ministry", "name": "Children's Ministry", "description": "Ministry for children ages 0-12", "category": "Ministry", "memberCount": 12, "leaderId": "p-002", "trackAttendance": True, "tags": ["children", "kids"], "createdAt": "2019-06-01"},
    {"id": "young-adults", "name": "Young Adults", "description": "Fellowship for young adults 18-30", "category": "Ministry", "memberCount": 8, "leaderId": "p-018", "trackAttendance": True, "tags": ["young-adults", "fellowship"], "createdAt": "2020-01-10"},
    {"id": "seniors", "name": "Senior Saints", "description": "Ministry for senior members", "category": "Ministry", "memberCount": 3, "leaderId": "p-020", "trackAttendance": True, "tags": ["seniors", "fellowship"], "createdAt": "2019-09-01"},
    {"id": "worship-team", "name": "Worship Team", "description": "Music and worship ministry", "category": "Serve", "memberCount": 8, "leaderId": "p-031", "trackAttendance": True, "tags": ["worship", "music", "serve"], "createdAt": "2019-04-20"},
    {"id": "prayer-team", "name": "Prayer Team", "description": "Intercessory prayer ministry", "category": "Serve", "memberCount": 6, "leaderId": "p-012", "trackAttendance": True, "tags": ["prayer", "serve"], "createdAt": "2019-05-15"},
    {"id": "hospitality", "name": "Hospitality Team", "description": "Welcoming and serving guests", "category": "Serve", "memberCount": 5, "leaderId": "p-027", "trackAttendance": True, "tags": ["hospitality", "serve"], "createdAt": "2020-02-01"},
    {"id": "media-team", "name": "Media Team", "description": "Audio, video, and technology ministry", "category": "Serve", "memberCount": 4, "leaderId": "p-028", "trackAttendance": True, "tags": ["media", "tech", "serve"], "createdAt": "2020-06-01"},
    {"id": "outreach", "name": "Outreach Team", "description": "Community outreach and evangelism", "category": "Serve", "memberCount": 4, "leaderId": "p-041", "trackAttendance": True, "tags": ["outreach", "evangelism", "serve"], "createdAt": "2020-03-15"},
    {"id": "deacons", "name": "Deacons", "description": "Church deacons serving the congregation", "category": "Leadership", "memberCount": 4, "leaderId": "p-006", "trackAttendance": False, "tags": ["leadership", "deacons"], "createdAt": "2019-01-01"},
    {"id": "elders", "name": "Elders", "description": "Church elders providing spiritual leadership", "category": "Leadership", "memberCount": 3, "leaderId": "p-036", "trackAttendance": False, "tags": ["leadership", "elders"], "createdAt": "2019-01-01"}
]

events_data = [
    {"id": "e-001", "title": "Sunday Morning Service", "description": "Weekly Sunday morning worship service", "startDate": "2026-02-09", "endDate": "2026-02-09", "startTime": "10:00", "endTime": "12:00", "location": {"name": "Main Sanctuary", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Worship", "isPublic": True, "requiresRSVP": False, "status": "upcoming", "attendeeCount": 45, "createdBy": "p-001"},
    {"id": "e-002", "title": "Wednesday Prayer Meeting", "description": "Midweek prayer and Bible study", "startDate": "2026-02-12", "endDate": "2026-02-12", "startTime": "19:00", "endTime": "20:30", "location": {"name": "Fellowship Hall", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Prayer", "isPublic": True, "requiresRSVP": False, "status": "upcoming", "attendeeCount": 28, "createdBy": "p-001"},
    {"id": "e-003", "title": "Men's Breakfast", "description": "Monthly men's fellowship breakfast", "startDate": "2026-02-15", "endDate": "2026-02-15", "startTime": "07:30", "endTime": "09:00", "location": {"name": "Fellowship Hall", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Fellowship", "groupId": "mens-ministry", "isPublic": False, "requiresRSVP": True, "capacity": 30, "status": "upcoming", "attendeeCount": 18, "createdBy": "p-016"},
    {"id": "e-004", "title": "Youth Game Night", "description": "Fun night of games and fellowship for youth", "startDate": "2026-02-14", "endDate": "2026-02-14", "startTime": "18:00", "endTime": "21:00", "location": {"name": "Youth Center", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Youth", "groupId": "youth-ministry", "isPublic": False, "requiresRSVP": True, "capacity": 40, "status": "upcoming", "attendeeCount": 22, "createdBy": "p-013"},
    {"id": "e-005", "title": "Community Outreach Day", "description": "Serving our local community with love", "startDate": "2026-02-22", "endDate": "2026-02-22", "startTime": "09:00", "endTime": "14:00", "location": {"name": "City Park", "address": "500 Park Avenue", "city": "Springfield", "state": "IL"}, "category": "Outreach", "isPublic": True, "requiresRSVP": True, "status": "upcoming", "attendeeCount": 35, "createdBy": "p-041"},
    {"id": "e-006", "title": "Easter Sunday Celebration", "description": "Special Easter worship celebration", "startDate": "2026-04-05", "endDate": "2026-04-05", "startTime": "09:00", "endTime": "12:00", "location": {"name": "Main Sanctuary", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Worship", "isPublic": True, "requiresRSVP": False, "status": "upcoming", "attendeeCount": 0, "createdBy": "p-001"},
    {"id": "e-007", "title": "Women's Bible Study", "description": "Weekly women's Bible study", "startDate": "2026-02-11", "endDate": "2026-02-11", "startTime": "10:00", "endTime": "11:30", "location": {"name": "Room 201", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Study", "groupId": "womens-ministry", "isPublic": False, "requiresRSVP": False, "status": "upcoming", "attendeeCount": 12, "createdBy": "p-017"},
    {"id": "e-008", "title": "Choir Practice", "description": "Weekly choir rehearsal", "startDate": "2026-02-13", "endDate": "2026-02-13", "startTime": "18:30", "endTime": "20:00", "location": {"name": "Choir Room", "address": "100 Church Street", "city": "Springfield", "state": "IL"}, "category": "Worship", "groupId": "worship-team", "isPublic": False, "requiresRSVP": False, "status": "upcoming", "attendeeCount": 8, "createdBy": "p-031"}
]

tasks_data = [
    {"id": "t-001", "title": "Prepare Sunday sermon slides", "description": "Create PowerPoint slides for the upcoming Sunday sermon", "status": "in-progress", "priority": "high", "assignedToId": "p-028", "assignedToType": "person", "dueDate": "2026-02-08", "createdBy": "p-001", "createdAt": "2026-02-01"},
    {"id": "t-002", "title": "Set up chairs for youth event", "description": "Arrange seating in Youth Center for game night", "status": "open", "priority": "medium", "assignedToId": "p-013", "assignedToType": "person", "dueDate": "2026-02-14", "createdBy": "p-001", "createdAt": "2026-02-03"},
    {"id": "t-003", "title": "Coordinate volunteers for outreach", "description": "Contact and schedule volunteers for community outreach day", "status": "in-progress", "priority": "high", "assignedToId": "outreach", "assignedToType": "group", "dueDate": "2026-02-20", "createdBy": "p-041", "createdAt": "2026-02-01"},
    {"id": "t-004", "title": "Update church website", "description": "Add new events and update announcements section", "status": "completed", "priority": "medium", "assignedToId": "p-048", "assignedToType": "person", "dueDate": "2026-02-05", "createdBy": "p-001", "createdAt": "2026-01-28"},
    {"id": "t-005", "title": "Order supplies for breakfast", "description": "Purchase food supplies for men's breakfast", "status": "open", "priority": "medium", "assignedToId": "p-006", "assignedToType": "person", "dueDate": "2026-02-14", "createdBy": "p-016", "createdAt": "2026-02-04"},
    {"id": "t-006", "title": "Sound system check", "description": "Test and prepare sound system for Sunday service", "status": "open", "priority": "high", "assignedToId": "media-team", "assignedToType": "group", "dueDate": "2026-02-08", "createdBy": "p-028", "createdAt": "2026-02-05"},
    {"id": "t-007", "title": "Print bulletins", "description": "Print Sunday service bulletins", "status": "open", "priority": "low", "assignedToId": "p-027", "assignedToType": "person", "dueDate": "2026-02-08", "createdBy": "p-001", "createdAt": "2026-02-05"},
    {"id": "t-008", "title": "Prepare nursery supplies", "description": "Stock nursery with diapers and snacks", "status": "completed", "priority": "low", "assignedToId": "p-002", "assignedToType": "person", "dueDate": "2026-02-06", "createdBy": "p-001", "createdAt": "2026-02-01"}
]

announcements_data = [
    {"id": "a-001", "title": "Church Potluck Next Sunday", "message": "Join us for a fellowship potluck after the Sunday service on February 16th. Please bring a dish to share!", "priority": "normal", "createdBy": "p-001", "createdAt": "2026-02-05", "expiresAt": "2026-02-17"},
    {"id": "a-002", "title": "Easter Service Times", "message": "Mark your calendars! Our Easter celebration services will be held at 9:00 AM and 11:00 AM on April 5th. Invite your family and friends!", "priority": "important", "createdBy": "p-001", "createdAt": "2026-02-01"},
    {"id": "a-003", "title": "New Member Class Starting", "message": "Interested in learning more about our church? Our new member class begins February 23rd at 9:00 AM in Room 101.", "priority": "normal", "createdBy": "p-016", "createdAt": "2026-02-03"},
    {"id": "a-004", "title": "Building Maintenance Notice", "message": "The west entrance will be closed for repairs from February 10-12. Please use the main entrance during this time.", "priority": "urgent", "createdBy": "p-001", "createdAt": "2026-02-06"}
]

blessings_data = [
    {"id": "br-001", "personId": "p-003", "requestMessage": "Please pray for my upcoming job interview next week. I really need this opportunity.", "status": "pending", "createdAt": "2026-02-05"},
    {"id": "br-002", "personId": "p-012", "requestMessage": "My mother is in the hospital. Please pray for her speedy recovery and for peace for our family.", "status": "replied", "adminReply": "We are praying for your mother's complete healing and for strength for your family during this time. Please let us know if there's anything else we can do to support you.", "repliedBy": "p-001", "repliedAt": "2026-02-04", "createdAt": "2026-02-03"},
    {"id": "br-003", "personId": "p-018", "requestMessage": "Pray for wisdom as my wife and I make decisions about our future and starting a family.", "status": "pending", "createdAt": "2026-02-06"},
    {"id": "br-004", "personId": "p-041", "requestMessage": "Please pray for the success of our upcoming community outreach event.", "status": "completed", "adminReply": "We are excited about the outreach and will be praying for God's blessing on this ministry. May many lives be touched!", "repliedBy": "p-001", "repliedAt": "2026-02-02", "createdAt": "2026-02-01"},
    {"id": "br-005", "personId": "p-047", "requestMessage": "Thanksgiving prayer - Thank God for the safe arrival of our new grandchild!", "status": "replied", "adminReply": "Congratulations on your new grandchild! We rejoice with your family and thank God for this precious gift!", "repliedBy": "p-016", "repliedAt": "2026-02-05", "createdAt": "2026-02-04"}
]

attendance_data = [
    {"id": "ar-001", "personId": "p-001", "eventId": "e-001", "checkInTime": "2026-02-02T09:45:00", "checkOutTime": "2026-02-02T12:15:00", "createdAt": "2026-02-02"},
    {"id": "ar-002", "personId": "p-002", "eventId": "e-001", "checkInTime": "2026-02-02T09:50:00", "checkOutTime": "2026-02-02T12:10:00", "createdAt": "2026-02-02"},
    {"id": "ar-003", "personId": "p-006", "eventId": "e-001", "checkInTime": "2026-02-02T09:40:00", "checkOutTime": "2026-02-02T12:20:00", "createdAt": "2026-02-02"},
    {"id": "ar-004", "personId": "p-016", "eventId": "e-002", "checkInTime": "2026-02-05T18:55:00", "checkOutTime": "2026-02-05T20:35:00", "createdAt": "2026-02-05"}
]

async def migrate_data():
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    
    print("Starting data migration...")
    
    person_id_map = {}
    household_id_map = {}
    group_id_map = {}
    event_id_map = {}
    task_id_map = {}
    
    print("1. Migrating People...")
    for person in people_data:
        person_doc = {k: v for k, v in person.items() if k != "id"}
        # Convert date strings to datetime objects (MongoDB requires datetime, not date)
        person_doc["birthDate"] = datetime.strptime(person_doc["birthDate"], "%Y-%m-%d")
        person_doc["joinDate"] = datetime.strptime(person_doc["joinDate"], "%Y-%m-%d")
        person_doc["createdAt"] = datetime.utcnow()
        person_doc["updatedAt"] = datetime.utcnow()
        result = await db.people.insert_one(person_doc)
        person_id_map[person["id"]] = str(result.inserted_id)
    print(f"   Migrated {len(people_data)} people")
    
    print("2. Migrating Households...")
    for household in households_data:
        household_doc = {k: v for k, v in household.items() if k != "id"}
        household_doc["memberIds"] = [ObjectId(person_id_map[mid]) for mid in household_doc["memberIds"]]
        household_doc["headOfHousehold"] = ObjectId(person_id_map[household_doc["headOfHousehold"]])
        household_doc["createdAt"] = datetime.strptime(household_doc["createdAt"], "%Y-%m-%d")
        household_doc["updatedAt"] = datetime.utcnow()
        result = await db.households.insert_one(household_doc)
        household_id_map[household["id"]] = str(result.inserted_id)
    print(f"   Migrated {len(households_data)} households")
    
    print("3. Updating People with Household IDs...")
    for person in people_data:
        if person.get("householdId"):
            await db.people.update_one(
                {"email": person["email"]},
                {"$set": {"householdId": ObjectId(household_id_map[person["householdId"]])}}
            )
    print("   Updated people with household references")
    
    print("4. Migrating Groups...")
    for group in groups_data:
        group_doc = {k: v for k, v in group.items() if k not in ["id", "memberCount", "leaderId"]}
        if group.get("leaderId"):
            group_doc["leaderId"] = ObjectId(person_id_map[group["leaderId"]])
        group_doc["memberIds"] = []
        group_doc["createdAt"] = datetime.strptime(group_doc["createdAt"], "%Y-%m-%d")
        group_doc["updatedAt"] = datetime.utcnow()
        result = await db.groups.insert_one(group_doc)
        group_id_map[group["id"]] = str(result.inserted_id)
    print(f"   Migrated {len(groups_data)} groups")
    
    print("5. Updating People with Group IDs...")
    for person in people_data:
        if person.get("groups"):
            group_object_ids = [ObjectId(group_id_map[gid]) for gid in person["groups"] if gid in group_id_map]
            await db.people.update_one(
                {"email": person["email"]},
                {"$set": {"groups": group_object_ids}}
            )
    print("   Updated people with group references")
    
    print("6. Updating Groups with Member IDs...")
    for person in people_data:
        for group_id in person.get("groups", []):
            if group_id in group_id_map:
                await db.groups.update_one(
                    {"_id": ObjectId(group_id_map[group_id])},
                    {"$addToSet": {"memberIds": ObjectId(person_id_map[person["id"]])}}
                )
    for group_id in group_id_map:
        group = await db.groups.find_one({"_id": ObjectId(group_id_map[group_id])})
        if group:
            member_count = len(group.get("memberIds", []))
            await db.groups.update_one(
                {"_id": ObjectId(group_id_map[group_id])},
                {"$set": {"memberCount": member_count}}
            )
    print("   Updated groups with member references")
    
    print("7. Migrating Events...")
    for event in events_data:
        event_doc = {k: v for k, v in event.items() if k not in ["id", "attendeeCount", "createdBy", "groupId"]}
        # Convert date strings to datetime objects (MongoDB requires datetime, not date)
        event_doc["startDate"] = datetime.strptime(event_doc["startDate"], "%Y-%m-%d")
        event_doc["endDate"] = datetime.strptime(event_doc["endDate"], "%Y-%m-%d")
        if event.get("groupId"):
            event_doc["groupId"] = ObjectId(group_id_map[event["groupId"]])
        event_doc["createdBy"] = ObjectId(person_id_map[event["createdBy"]])
        event_doc["attendeeIds"] = []
        event_doc["attendeeCount"] = 0
        event_doc["createdAt"] = datetime.utcnow()
        event_doc["updatedAt"] = datetime.utcnow()
        result = await db.events.insert_one(event_doc)
        event_id_map[event["id"]] = str(result.inserted_id)
    print(f"   Migrated {len(events_data)} events")
    
    print("8. Migrating Tasks...")
    for task in tasks_data:
        task_doc = {k: v for k, v in task.items() if k not in ["id", "createdBy", "assignedToId", "createdAt"]}
        # Convert date strings to datetime objects (MongoDB requires datetime, not date)
        task_doc["dueDate"] = datetime.strptime(task_doc["dueDate"], "%Y-%m-%d")
        if task["assignedToType"] == "person":
            task_doc["assignedToId"] = ObjectId(person_id_map[task["assignedToId"]])
        else:
            task_doc["assignedToId"] = ObjectId(group_id_map[task["assignedToId"]])
        task_doc["createdBy"] = ObjectId(person_id_map[task["createdBy"]])
        task_doc["createdAt"] = datetime.strptime(task["createdAt"], "%Y-%m-%d")
        task_doc["updatedAt"] = datetime.utcnow()
        result = await db.tasks.insert_one(task_doc)
        task_id_map[task["id"]] = str(result.inserted_id)
    print(f"   Migrated {len(tasks_data)} tasks")
    
    print("9. Migrating Announcements...")
    for announcement in announcements_data:
        announcement_doc = {k: v for k, v in announcement.items() if k not in ["id", "createdBy", "createdAt", "expiresAt"]}
        announcement_doc["createdBy"] = ObjectId(person_id_map[announcement["createdBy"]])
        announcement_doc["createdAt"] = datetime.strptime(announcement["createdAt"], "%Y-%m-%d")
        if announcement.get("expiresAt"):
            announcement_doc["expiresAt"] = datetime.strptime(announcement["expiresAt"], "%Y-%m-%d")
        announcement_doc["isActive"] = True
        await db.announcements.insert_one(announcement_doc)
    print(f"   Migrated {len(announcements_data)} announcements")
    
    print("10. Migrating Blessing Requests...")
    for blessing in blessings_data:
        blessing_doc = {k: v for k, v in blessing.items() if k not in ["id", "personId", "createdAt", "repliedBy", "repliedAt"]}
        blessing_doc["personId"] = ObjectId(person_id_map[blessing["personId"]])
        blessing_doc["createdAt"] = datetime.strptime(blessing["createdAt"], "%Y-%m-%d")
        blessing_doc["updatedAt"] = datetime.utcnow()
        if blessing.get("repliedBy"):
            blessing_doc["repliedBy"] = ObjectId(person_id_map[blessing["repliedBy"]])
        if blessing.get("repliedAt"):
            blessing_doc["repliedAt"] = datetime.strptime(blessing["repliedAt"], "%Y-%m-%d")
        await db.blessing_requests.insert_one(blessing_doc)
    print(f"   Migrated {len(blessings_data)} blessing requests")
    
    print("11. Migrating Attendance Records...")
    for attendance in attendance_data:
        attendance_doc = {k: v for k, v in attendance.items() if k not in ["id", "personId", "eventId", "checkInTime", "checkOutTime", "createdAt"]}
        attendance_doc["personId"] = ObjectId(person_id_map[attendance["personId"]])
        attendance_doc["eventId"] = ObjectId(event_id_map[attendance["eventId"]])
        attendance_doc["checkInTime"] = datetime.fromisoformat(attendance["checkInTime"].replace("Z", "+00:00"))
        if attendance.get("checkOutTime"):
            attendance_doc["checkOutTime"] = datetime.fromisoformat(attendance["checkOutTime"].replace("Z", "+00:00"))
        attendance_doc["createdAt"] = datetime.strptime(attendance["createdAt"], "%Y-%m-%d")
        await db.attendance_records.insert_one(attendance_doc)
    print(f"   Migrated {len(attendance_data)} attendance records")
    
    print("12. Creating User Accounts...")
    admin_count = 0
    user_count = 0
    for person in people_data:
        person_obj_id = ObjectId(person_id_map[person["id"]])
        is_admin = person["id"] == "p-001"
        password = "Admin@123" if is_admin else "User@123"
        
        # Hash password directly using bcrypt to avoid passlib initialization issues
        password_bytes = password.encode('utf-8')
        if len(password_bytes) > 72:
            password_bytes = password_bytes[:72]
        password_hash = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')
        
        user_doc = {
            "email": person["email"],
            "passwordHash": password_hash,
            "admin": is_admin,
            "firstName": person["firstName"],
            "lastName": person["lastName"],
            "personId": person_obj_id,
            "isActive": True,
            "createdAt": datetime.utcnow(),
            "lastLogin": None
        }
        await db.users.insert_one(user_doc)
        if is_admin:
            admin_count += 1
        else:
            user_count += 1
    print(f"   Created {admin_count} admin users and {user_count} regular users")
    
    print("13. Creating Default Settings...")
    settings_doc = {
        "churchName": "Grace Community Church",
        "contactEmail": "info@gracechurch.org",
        "phone": "(217) 555-0100",
        "website": "https://gracechurch.org",
        "address": "100 Church Street, Springfield, IL 62701",
        "serviceTimes": [
            {"name": "Sunday Morning Service", "day": "Sunday", "startTime": "10:00", "endTime": "12:00"},
            {"name": "Wednesday Prayer Meeting", "day": "Wednesday", "startTime": "19:00", "endTime": "20:30"}
        ],
        "notificationSettings": {
            "newBlessingRequests": True,
            "eventRSVPs": True,
            "taskAssignments": True,
            "weeklySummary": False
        },
        "pushNotificationSettings": {
            "desktopEnabled": True,
            "soundEnabled": False
        },
        "updatedAt": datetime.utcnow()
    }
    await db.settings.insert_one(settings_doc)
    print("   Created default settings")
    
    print("\nMigration completed successfully!")
    print("\nDefault Credentials:")
    print("Admin: robert.johnson@email.com / Admin@123")
    print("Users: [person email] / User@123")
    print("\nPlease change passwords after first login!")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(migrate_data())

