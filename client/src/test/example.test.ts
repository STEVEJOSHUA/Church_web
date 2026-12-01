import { describe, expect, it } from "vitest";
import { describePermissions, digitsOnly, hasPermission, withAttendanceDirectory } from "@/utils/permissions";
import { householdPayloadSchema, loginIdentifierSchema, otpCodeSchema, personPayloadSchema } from "@/utils/formValidation";

const person = {
  firstName: "Grace",
  lastName: "Thomas",
  email: "",
  phone: "",
  birthDate: "1995-04-12",
  gender: "female",
  maritalStatus: "single",
  role: "relative",
  groups: [],
  address: { street: "1 Main St", city: "Chennai", state: "TN", zip: "600001" },
  joinDate: "2026-01-01",
  isActive: true,
};

describe("permissions", () => {
  it("grants exact, wildcard and module wildcard permissions", () => {
    expect(hasPermission(["people:read"], "people:read")).toBe(true);
    expect(hasPermission(["*"], "events:write")).toBe(true);
    expect(hasPermission(["events:*"], "events:write")).toBe(true);
    expect(hasPermission(["people:read"], "people:write")).toBe(false);
  });

  it("treats manage as including view", () => {
    expect(hasPermission(["attendance:write"], "attendance:read")).toBe(true);
    expect(hasPermission(["attendance:read"], "attendance:write")).toBe(false);
  });

  it("adds the directory and events list for attendance volunteers", () => {
    expect(withAttendanceDirectory(["attendance:write"]).sort()).toEqual(["attendance:write", "events:read", "people:read"]);
    expect(withAttendanceDirectory(["tasks:read"])).toEqual(["tasks:read"]);
  });

  it("describes permissions in plain language", () => {
    expect(describePermissions(["attendance:write", "people:read", "events:read"])).toBe("Attendance (record) · People directory · Events");
    expect(describePermissions([])).toBe("");
  });

  it("strips non-digits from phone numbers", () => {
    expect(digitsOnly("+91 98765-01234")).toBe("919876501234");
  });
});

describe("form validation", () => {
  it("accepts a child with no email or phone", () => {
    expect(personPayloadSchema.safeParse(person).success).toBe(true);
  });

  it("rejects an invalid email but accepts a valid one", () => {
    expect(personPayloadSchema.safeParse({ ...person, email: "not-an-email" }).success).toBe(false);
    expect(personPayloadSchema.safeParse({ ...person, email: "grace@example.com" }).success).toBe(true);
  });

  it("requires a wedding date only for married people", () => {
    expect(personPayloadSchema.safeParse({ ...person, maritalStatus: "married" }).success).toBe(false);
    expect(personPayloadSchema.safeParse({ ...person, maritalStatus: "married", weddingDate: "2020-02-02" }).success).toBe(true);
    expect(personPayloadSchema.safeParse({ ...person, weddingDate: "2020-02-02" }).success).toBe(false);
  });

  it("requires a household head and at least one member", () => {
    const base = { name: "Thomas Family", address: person.address, headOfHousehold: "p1", memberIds: ["p1"] };
    expect(householdPayloadSchema.safeParse(base).success).toBe(true);
    expect(householdPayloadSchema.safeParse({ ...base, memberIds: [] }).success).toBe(false);
    expect(householdPayloadSchema.safeParse({ ...base, headOfHousehold: "" }).success).toBe(false);
  });

  it("validates sign-in identifiers and one-time codes", () => {
    expect(loginIdentifierSchema.safeParse({ mobile: "" }).success).toBe(false);
    expect(loginIdentifierSchema.safeParse({ mobile: "12345" }).success).toBe(false);
    expect(loginIdentifierSchema.safeParse({ mobile: "+91 91768 79192" }).success).toBe(true);
    expect(loginIdentifierSchema.safeParse({ mobile: "member@example.com" }).success).toBe(true);
    expect(loginIdentifierSchema.safeParse({ mobile: "not-an-email@" }).success).toBe(false);
    expect(otpCodeSchema.safeParse("123456").success).toBe(true);
    expect(otpCodeSchema.safeParse("12345").success).toBe(false);
    expect(otpCodeSchema.safeParse("12a456").success).toBe(false);
  });
});
