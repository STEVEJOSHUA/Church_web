import { expect, test, type Page } from "@playwright/test";
import * as XLSX from "xlsx";
import { ADMIN, signIn, uniqueSuffix } from "./helpers";

const API = process.env.E2E_API_URL || "http://127.0.0.1:8050/api";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function sheet(header: string[], rows: unknown[][]): Buffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), "People");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

function firstRound(tag: string): Buffer {
  const header = ["First Name", "Last Name", "Gender", "DOB", "Marital Status", "Wedding Date", "Family", "Role", "Parent Family", "Street", "City", "Pincode"];
  return sheet(header, [
    ["Abel", `Imp${tag}`, "M", new Date(1961, 2, 12), "married", "20-05-1985", `P${tag}`, "head", "", "4, Church Road", "Chennai", 600001],
    ["Hannah", `Imp${tag}`, "F", "01-07-1964", "married", "1985-05-20", `P${tag}`, "spouse", "", "", "", ""],
    ["Seth", `Imp${tag}`, "M", "1990-02-02", "married", "2018-11-11", `C${tag}`, "head", `P${tag}`, "9 Lake View", "Chennai", 600002],
    ["Naomi", `Imp${tag}`, "F", "1992-06-06", "married", "2018-11-11", `C${tag}`, "spouse", "", "", "", ""],
    ["Nobirth", `Imp${tag}`, "M", "", "single", "", "", "", "", "", "", ""],
  ]);
}

type ApiPerson = { firstName: string; memberId: string; householdId?: string; originHouseholdId?: string; birthDate: string | null; role: string; missingDetails: string[] };

async function peopleTagged(page: Page, tag: string) {
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  const res = await page.request.get(`${API}/people`, { params: { search: `Imp${tag}`, limit: 50 }, headers: { Authorization: `Bearer ${token}` } });
  const people: ApiPerson[] = (await res.json()).data;
  return Object.fromEntries(people.map((p) => [p.firstName, p]));
}

async function upload(page: Page, name: string, buffer: Buffer) {
  await page.getByTestId("people-import-input").setInputFiles({ name, mimeType: XLSX_MIME, buffer });
  return page.getByRole("dialog", { name: "Bulk import people" });
}

test.describe("people bulk import", () => {
  test("TC-IMP-01 Excel import gives member IDs, links the married son, and saves unknown details empty", async ({ page }) => {
    const tag = uniqueSuffix();
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/people");
    const dialog = await upload(page, "church-members.xlsx", firstRound(tag));

    await expect(dialog.getByLabel("Import summary")).toContainText("5 new");
    await expect(dialog.getByLabel("Import summary")).toContainText("2 new families");
    await expect(dialog.getByLabel("Rows with problems")).toHaveCount(0);
    const families = dialog.getByLabel("Families to create");
    await expect(families).toContainText(`Abel Imp${tag} Family`);
    await expect(families).toContainText(`Linked to parents' family P${tag}`);

    await dialog.getByRole("button", { name: "Import 5 people" }).click();
    await expect(dialog).toContainText("Added 5 people with member IDs");
    await expect(dialog).toContainText("Set up 2 new families");
    await expect(dialog.getByRole("button", { name: "Download member ID list" })).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
    await expect(dialog).toBeHidden();

    const by = await peopleTagged(page, tag);
    expect(Object.keys(by).sort()).toEqual(["Abel", "Hannah", "Naomi", "Nobirth", "Seth"]);
    const numbers = ["Abel", "Hannah", "Seth", "Naomi", "Nobirth"].map((n) => Number(by[n].memberId.slice(1)));
    expect(numbers).toEqual([numbers[0], numbers[0] + 1, numbers[0] + 2, numbers[0] + 3, numbers[0] + 4]);
    expect(by.Abel.birthDate?.slice(0, 10)).toBe("1961-03-12");
    expect(by.Hannah.householdId).toBe(by.Abel.householdId);
    expect(by.Seth.householdId).not.toBe(by.Abel.householdId);
    expect(by.Seth.originHouseholdId).toBe(by.Abel.householdId);
    expect(by.Naomi.role).toBe("spouse");
    expect(by.Nobirth.birthDate).toBeNull();
    expect(by.Nobirth.missingDetails).toEqual(["birthDate"]);
  });

  test("TC-IMP-02 Member IDs page lists IDs, and a second import fills a missing birth date without duplicates", async ({ page }) => {
    const tag = uniqueSuffix();
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/people");
    let dialog = await upload(page, "round-one.xlsx", firstRound(tag));
    await dialog.getByRole("button", { name: "Import 5 people" }).click();
    await expect(dialog).toContainText("Added 5 people");
    await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
    const before = await peopleTagged(page, tag);
    const nobirth = before.Nobirth;

    await page.goto("/admin/member-ids");
    await expect(page.getByRole("heading", { name: "Member IDs" })).toBeVisible();
    await page.getByLabel("Search members").fill(`Imp${tag}`);
    await expect(page.getByText("Showing 5 of")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(`${nobirth.memberId}.*Nobirth`) })).toContainText("birth date");
    await page.getByLabel("Only people with details missing").check();
    await expect(page.getByText("Showing 1 of")).toBeVisible();

    await page.goto("/admin/people");
    const second = sheet(["memberId", "First Name", "Last Name", "DOB"], [[nobirth.memberId, "Nobirth", `Imp${tag}`, "15-08-1995"]]);
    dialog = await upload(page, "round-two.xlsx", second);
    await expect(dialog.getByLabel("Import summary")).toContainText("1 to update");
    await expect(dialog.getByLabel("People to update")).toContainText(`(${nobirth.memberId}): adds birth date`);
    await dialog.getByRole("button", { name: "Update 1 person" }).click();
    await expect(dialog).toContainText("Updated 1 person");
    await dialog.getByRole("button", { name: "Close", exact: true }).first().click();

    const after = await peopleTagged(page, tag);
    expect(Object.keys(after)).toHaveLength(5);
    expect(after.Nobirth.memberId).toBe(nobirth.memberId);
    expect(after.Nobirth.birthDate?.slice(0, 10)).toBe("1995-08-15");
    expect(after.Nobirth.missingDetails).toEqual([]);
  });
});
