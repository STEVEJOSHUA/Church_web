import asyncio
import re

from test_api import admin, client, make_member, person_payload

assert client and admin


def family_sheet():
    """A father's family, a married son with his own family linked back, and a single member."""
    return [
        {"First Name": "Joseph", "Last Name": "Daniel", "Gender": "M", "DOB": "12-03-1960", "Marital Status": "Married",
         "Wedding Date": "1985-05-20", "Family": "F01", "Role": "Head", "Mobile": "9800000001", "Street": "4, Church Road",
         "City": "Chennai", "State": "TN", "Pincode": 600001, "Area": "north zone", "Groups": "Choir; Elders", "Allow Login": "yes"},
        {"First Name": "Mary", "Last Name": "Daniel", "Gender": "female", "DOB": "1964-07-01", "Family": "F01", "Role": "wife",
         "Wedding Date": "1985-05-20"},
        {"First Name": "Ruth", "Last Name": "Daniel", "Gender": "F", "DOB": "2012-01-09", "Family": "F01", "Role": "daughter"},
        {"First Name": "Steve", "Last Name": "Daniel", "Gender": "M", "DOB": "1990-02-02", "Marital Status": "married",
         "Wedding Date": "2018-11-11", "Family": "F02", "Role": "head", "Parent Family": "F01", "Street": "9 Lake View",
         "City": "Chennai", "State": "TN", "Pincode": "600002"},
        {"First Name": "Anu", "Last Name": "Daniel", "Gender": "F", "DOB": "1992-06-06", "Marital Status": "married",
         "Wedding Date": "2018-11-11", "Family": "F02", "Role": "spouse"},
        {"First Name": "Sam", "Last Name": "Peter", "Gender": "male", "DOB": "1999/04/04", "Marital Status": "single"},
    ]


def check(client, admin, rows):
    r = client.post("/api/people/import", json={"rows": rows}, headers=admin)
    assert r.status_code == 200, r.text
    return r.json()["data"]


def commit(client, admin, rows, only=None):
    body = {"rows": rows, "commit": True, **({"only": only} if only is not None else {})}
    r = client.post("/api/people/import", json=body, headers=admin)
    assert r.status_code == 200, r.text
    return r.json()["data"]


def people_by_name(client, admin):
    data = client.get("/api/people", params={"limit": 500}, headers=admin).json()["data"]
    return {f"{p['firstName']} {p['lastName']}".strip(): p for p in data}


def number(member_id):
    assert re.fullmatch(r"M\d{4,}", member_id or ""), member_id
    return int(member_id[1:])


def setup_area_and_groups(client, admin):
    client.post("/api/areas", json={"name": "North Zone"}, headers=admin)
    for name in ("Choir", "Elders"):
        client.post("/api/groups", json={"name": name, "description": "", "category": "ministry"}, headers=admin)


def test_preview_builds_families_without_saving(client, admin):
    setup_area_and_groups(client, admin)
    plan = check(client, admin, family_sheet())
    s = plan["summary"]
    assert (s["total"], s["ready"], s["errors"], s["families"], s["waiting"], s["logins"]) == (6, 6, 0, 2, 0, 1)
    families = {f["label"]: f for f in plan["families"]}
    assert families["F01"]["name"] == "Joseph Daniel Family" and families["F01"]["status"] == "new"
    assert [m["role"] for m in families["F01"]["members"]] == ["head", "spouse", "child"]
    assert families["F02"]["parentFamilies"] == ["F01"]
    flat = [n for batch in plan["batches"] for n in batch]
    assert flat.index(2) < flat.index(5), "the parents' family is saved before the married son's"
    ruth = next(r for r in plan["rows"] if r["name"] == "Ruth Daniel")
    assert ruth["status"] == "ready" and not ruth["errors"]
    assert "Steve Daniel" not in people_by_name(client, admin)


def test_import_links_married_son_and_gives_member_ids_in_sheet_order(client, admin):
    setup_area_and_groups(client, admin)
    result = commit(client, admin, family_sheet())
    assert result["summary"] == {"people": 6, "updated": 0, "households": 2, "logins": 1}
    ids = [r["memberId"] for r in result["rows"]]
    numbers = [number(i) for i in ids]
    assert numbers == list(range(numbers[0], numbers[0] + 6)), "one new ID per person, in sheet order"

    people = people_by_name(client, admin)
    joseph, mary, ruth, steve, anu, sam = (people[n] for n in (
        "Joseph Daniel", "Mary Daniel", "Ruth Daniel", "Steve Daniel", "Anu Daniel", "Sam Peter"))
    assert [p["memberId"] for p in (joseph, mary, ruth, steve, anu, sam)] == ids
    assert joseph["householdId"] == mary["householdId"] == ruth["householdId"]
    assert (joseph["role"], mary["role"], ruth["role"]) == ("head", "spouse", "child")
    assert (mary["maritalStatus"], ruth["maritalStatus"]) == ("married", "single")
    assert mary["address"]["street"] == "4, Church Road", "family members share the head's address"
    assert steve["householdId"] == anu["householdId"] != joseph["householdId"]
    assert steve["originHouseholdId"] == joseph["householdId"]
    assert sam["householdId"] is None and sam["role"] == "head"
    assert joseph["areaId"] and len(joseph["groups"]) == 2
    assert all(not p["missingDetails"] for p in (joseph, mary, ruth, steve, anu, sam))

    tree = client.get(f"/api/households/{joseph['householdId']}/family-tree", headers=admin).json()["data"]
    assert {m["firstName"] for m in tree["members"]} == {"Joseph", "Mary", "Ruth", "Steve"}
    home = client.get(f"/api/households/{steve['householdId']}", headers=admin).json()["data"]
    assert home["name"] == "Steve Daniel Family" and home["femaleHeadOfHousehold"] == anu["id"]

    again = check(client, admin, family_sheet())
    assert again["summary"]["unchanged"] == 6 and again["summary"]["ready"] == 0 and again["batches"] == []
    assert commit(client, admin, family_sheet())["summary"]["people"] == 0
    assert len(people_by_name(client, admin)) == len(people)


def test_gaps_are_saved_empty_and_real_problems_reported(client, admin):
    rows = [
        {"firstName": "No", "lastName": "Birthday", "gender": "male", "maritalStatus": "single"},
        {"firstName": "No", "lastName": "Gender", "birthDate": "1980-01-01", "maritalStatus": "single"},
        {"firstName": "Wed", "lastName": "Unknown", "gender": "male", "birthDate": "1980-01-01", "maritalStatus": "married"},
        {"firstName": "A", "lastName": "One", "gender": "male", "birthDate": "1980-01-01", "maritalStatus": "single", "family": "X", "role": "head"},
        {"firstName": "B", "lastName": "One", "gender": "male", "birthDate": "1981-01-01", "maritalStatus": "single", "family": "X", "role": "head"},
        {"firstName": "Kid", "lastName": "Two", "gender": "male", "birthDate": "2000-01-01", "maritalStatus": "single", "family": "Y", "role": "head", "parentFamily": "X"},
        {"firstName": "Lost", "lastName": "Link", "gender": "male", "birthDate": "2000-01-01", "maritalStatus": "single", "parentFamily": "Nowhere"},
        {"firstName": "Bad", "lastName": "Role", "gender": "male", "birthDate": "2000-01-01", "maritalStatus": "single", "family": "Z", "role": "cousin"},
        {"firstName": "Odd", "lastName": "Date", "gender": "female", "birthDate": "20-Nov", "maritalStatus": "single", "email": "odd @mail.com"},
        {"firstName": "Initial", "gender": "female", "birthDate": "1970-02-02", "maritalStatus": "widowed"},
    ]
    plan = check(client, admin, rows)
    by_name = {r["name"]: r for r in plan["rows"]}
    assert [r["name"] for r in plan["rows"] if r["status"] == "error"] == ["No Gender"]
    assert "Gender is missing" in by_name["No Gender"]["errors"]
    assert any("Birth date not known yet" in w for w in by_name["No Birthday"]["warnings"])
    assert any("Wedding date not known yet" in w for w in by_name["Wed Unknown"]["warnings"])
    assert any("2 people are marked as head" in w for w in by_name["A One"]["warnings"])
    assert any("once that family is set up" in w for w in by_name["Kid Two"]["warnings"])
    assert any("'Nowhere' is not in this file or the portal" in w for w in by_name["Lost Link"]["warnings"])
    assert any("role 'cousin'" in w for w in by_name["Bad Role"]["warnings"])
    assert any("'20-Nov' could not be read" in w for w in by_name["Odd Date"]["warnings"])
    assert any("Last name not known yet" in w for w in by_name["Initial"]["warnings"])
    assert plan["summary"]["waiting"] == 2 and plan["summary"]["families"] == 1

    assert commit(client, admin, rows)["summary"]["people"] == 9
    people = people_by_name(client, admin)
    assert "No Gender" not in people
    assert people["No Birthday"]["birthDate"] is None and people["No Birthday"]["missingDetails"] == ["birthDate"]
    assert people["Wed Unknown"]["missingDetails"] == ["weddingDate"]
    assert people["A One"]["familyLabel"] == "X" and people["A One"]["householdId"] is None
    assert "family" in people["A One"]["missingDetails"]
    assert people["Kid Two"]["parentFamilyLabel"] == "X" and people["Kid Two"]["householdId"]
    odd = people["Odd Date"]
    assert odd["birthDate"] is None and odd.get("email") is None
    assert "Birth date written as: 20-Nov" in odd["notes"] and "odd @mail.com" in odd["notes"]
    assert people["Initial"]["lastName"] == "" and people["Initial"]["missingDetails"] == ["lastName"]


def test_second_round_sets_up_families_and_only_fills_blanks(client, admin):
    round_one = [
        {"firstName": "Paul", "lastName": "Raj", "gender": "male", "maritalStatus": "married", "family": "F9", "mobilePhone": "9811111111",
         "street": "7 Hill St", "city": "Chennai", "zip": "600010"},
        {"firstName": "Priya", "lastName": "Raj", "gender": "female", "birthDate": "1985-03-03", "maritalStatus": "married", "family": "F9"},
        {"firstName": "Joel", "lastName": "Raj", "gender": "male", "birthDate": "2015-08-08", "maritalStatus": "single", "family": "F9"},
    ]
    first = commit(client, admin, round_one)
    assert first["summary"] == {"people": 3, "updated": 0, "households": 0, "logins": 0}
    ids = {r["name"]: r["memberId"] for r in first["rows"]}
    people = people_by_name(client, admin)
    assert all(people[n]["householdId"] is None and "family" in people[n]["missingDetails"] for n in ids)

    priya = people["Priya Raj"]
    r = client.put(f"/api/people/{priya['id']}", json={"mobilePhone": "9822222222"}, headers=admin)
    assert r.status_code == 200, r.text

    round_two = [
        {"memberId": ids["Paul Raj"], "firstName": "Paul", "lastName": "Raj", "birthDate": "02-02-1980", "weddingDate": "10-10-2010",
         "family": "F9", "role": "head"},
        {"memberId": ids["Priya Raj"].lower().replace("m0", "m"), "firstName": "Priya", "lastName": "Raj", "weddingDate": "10-10-2010",
         "mobilePhone": "9833333333", "family": "F9", "role": "spouse"},
        {"memberId": ids["Joel Raj"], "firstName": "Joel", "family": "F9", "role": "child"},
        {"firstName": "Grace", "lastName": "Raj", "gender": "female", "birthDate": "2020-01-01", "family": "F9", "role": "child"},
    ]
    plan = check(client, admin, round_two)
    statuses = {r["name"]: r["status"] for r in plan["rows"]}
    assert statuses == {"Paul Raj": "update", "Priya Raj": "update", "Joel": "update", "Grace Raj": "ready"}
    paul_row = next(r for r in plan["rows"] if r["name"] == "Paul Raj")
    assert {"birth date", "wedding date", "family"} <= set(paul_row["changes"])
    priya_row = next(r for r in plan["rows"] if r["name"] == "Priya Raj")
    assert any("Kept the portal's mobile (9822222222)" in w for w in priya_row["warnings"])
    assert plan["families"][0]["status"] == "new"

    second = commit(client, admin, round_two)
    assert second["summary"] == {"people": 1, "updated": 3, "households": 1, "logins": 0}
    people = people_by_name(client, admin)
    paul, priya, joel, grace = (people[n] for n in ("Paul Raj", "Priya Raj", "Joel Raj", "Grace Raj"))
    assert paul["householdId"] == priya["householdId"] == joel["householdId"] == grace["householdId"]
    assert (paul["role"], priya["role"], joel["role"], grace["role"]) == ("head", "spouse", "child", "child")
    assert paul["birthDate"].startswith("1980-02-02") and paul["weddingDate"].startswith("2010-10-10")
    assert priya["mobilePhone"] == "9822222222", "the office's edit is kept"
    assert grace["address"]["street"] == "7 Hill St", "a new child gets the head's address"
    assert number(grace["memberId"]) > max(number(i) for i in ids.values())
    assert all(not p["missingDetails"] for p in (paul, priya, joel, grace))
    assert "familyLabel" not in paul

    third = check(client, admin, round_two)
    assert third["summary"]["unchanged"] == 4 and third["batches"] == []


def test_same_name_without_birth_date_is_not_added_twice(client, admin):
    row = {"firstName": "Thomas", "lastName": "K", "gender": "male", "maritalStatus": "single"}
    first = commit(client, admin, [row])
    member_id = first["rows"][0]["memberId"]
    plan = check(client, admin, [row])
    assert plan["rows"][0]["status"] == "error"
    assert member_id in plan["rows"][0]["errors"][0]
    assert check(client, admin, [{**row, "memberId": member_id}])["rows"][0]["status"] == "unchanged"
    assert check(client, admin, [{**row, "memberId": "M9999"}])["rows"][0]["errors"][0].startswith("Member ID M9999 is not in the portal")


def test_member_ids_are_unique_and_never_reused(client, admin):
    from config import database

    a = client.post("/api/people", json=person_payload("Ann", "One"), headers=admin).json()["data"]
    b = client.post("/api/people", json=person_payload("Ben", "Two"), headers=admin).json()["data"]
    assert number(b["memberId"]) == number(a["memberId"]) + 1
    assert client.delete(f"/api/people/{b['id']}", headers=admin).status_code == 200
    c = client.post("/api/people", json=person_payload("Cal", "Three"), headers=admin).json()["data"]
    assert number(c["memberId"]) == number(b["memberId"]) + 1, "a deleted person's ID is not given again"
    r = client.put(f"/api/people/{c['id']}", json={"memberId": a["memberId"]}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["memberId"] == c["memberId"], "member IDs cannot be edited"
    assert client.get("/api/people", params={"search": c["memberId"]}, headers=admin).json()["data"][0]["id"] == c["id"]

    db = database.get_database()
    asyncio.run(db.people.insert_one({"firstName": "Old", "lastName": "Record", "gender": "male", "maritalStatus": "single",
                                      "role": "head", "address": {}, "groups": [], "isActive": True}))
    r = client.post("/api/people/member-ids/assign", headers=admin)
    assert r.status_code == 200, r.text
    assigned = r.json()["data"]["assigned"]
    assert [x["name"] for x in assigned] == ["Old Record"] and number(assigned[0]["memberId"]) == number(c["memberId"]) + 1
    assert client.post("/api/people/member-ids/assign", headers=admin).json()["data"]["assigned"] == []
    every = [p["memberId"] for p in client.get("/api/people", params={"limit": 500}, headers=admin).json()["data"]]
    assert len(every) == len(set(every)) and all(every)


def test_batches_link_to_a_family_saved_in_an_earlier_batch(client, admin):
    sheet = family_sheet()
    plan = check(client, admin, sheet)
    first = commit(client, admin, sheet, only=[2, 3, 4])
    assert first["summary"]["households"] == 1
    second = commit(client, admin, sheet, only=[5, 6, 7])
    assert second["summary"] == {"people": 3, "updated": 0, "households": 1, "logins": 0}
    people = people_by_name(client, admin)
    assert people["Steve Daniel"]["originHouseholdId"] == people["Joseph Daniel"]["householdId"]
    assert plan["summary"]["ready"] == 6


def test_parent_family_can_be_an_existing_household_and_duplicates_are_flagged(client, admin):
    commit(client, admin, family_sheet()[:3])
    rows = [
        {"firstName": "John", "lastName": "Daniel", "gender": "male", "birthDate": "1994-01-01", "maritalStatus": "single",
         "parentFamily": "Joseph Daniel Family"},
        {"firstName": "Mary", "lastName": "Daniel", "gender": "female", "birthDate": "1964-07-01", "maritalStatus": "single", "email": "x@example.com"},
        {"firstName": "Twin", "lastName": "A", "gender": "male", "birthDate": "1994-01-01", "maritalStatus": "single", "email": "same@example.com"},
        {"firstName": "Twin", "lastName": "B", "gender": "male", "birthDate": "1994-01-01", "maritalStatus": "single", "email": "Same@example.com"},
    ]
    plan = check(client, admin, rows)
    by_name = {r["name"]: r for r in plan["rows"]}
    assert by_name["John Daniel"]["status"] == "ready"
    mary = by_name["Mary Daniel"]
    assert mary["status"] == "update" and mary["changes"] == ["email"]
    assert any("Kept the portal's marital status (married)" in w for w in mary["warnings"])
    assert any("also on row 4" in e for e in by_name["Twin B"]["errors"])
    commit(client, admin, rows)
    people = people_by_name(client, admin)
    assert people["John Daniel"]["originHouseholdId"] == people["Joseph Daniel"]["householdId"]
    assert people["Mary Daniel"]["maritalStatus"] == "married" and people["Mary Daniel"]["email"] == "x@example.com"


def test_only_people_writers_can_import(client, admin):
    _, member = make_member(client, admin, "Lois", "9555555555")
    assert client.post("/api/people/import", json={"rows": family_sheet()}, headers=member).status_code == 403
    assert client.post("/api/people/import", json={"rows": family_sheet()}).status_code == 401
    assert client.post("/api/people/member-ids/assign", headers=member).status_code == 403
