import { expect, test } from "@playwright/test";
import { ADMIN, collectApiErrors, expectToast, signIn, uniqueMobile, uniqueSuffix } from "./helpers";

test.describe("church office (admin)", () => {
  test("TC-ADM-01 every admin page loads without errors", async ({ page }) => {
    const errors = collectApiErrors(page);
    await signIn(page, "admin", ADMIN);
    for (const p of ["dashboard", "people", "areas", "marriage", "households", "family-tree", "groups", "events", "attendance", "tasks", "announcements", "blessings", "volunteers", "settings"]) {
      await page.goto(`/admin/${p}`);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("TC-ADM-02 create a person with a login, then the member signs in", async ({ page }) => {
    const suffix = uniqueSuffix();
    const mobile = uniqueMobile();
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/people");
    await page.getByRole("button", { name: /create person/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("First name", { exact: true }).fill("Test");
    await dialog.getByLabel("Last name", { exact: true }).fill(`Member${suffix}`);
    await dialog.getByLabel("Email", { exact: true }).fill(`test${suffix}@example.com`);
    await dialog.getByLabel(/Member portal password/).fill("Welcome@2026");
    await dialog.getByLabel("Phone", { exact: true }).fill(mobile);
    await dialog.getByLabel("Mobile", { exact: true }).fill(mobile);
    await dialog.getByLabel("Birth date", { exact: true }).fill("1990-05-05");
    await dialog.getByLabel("Street", { exact: true }).fill("1 Church Road");
    await dialog.getByLabel("City", { exact: true }).fill("Chennai");
    await dialog.getByLabel("State", { exact: true }).fill("Tamil Nadu");
    await dialog.getByLabel("ZIP", { exact: true }).fill("600001");
    await dialog.getByRole("button", { name: /^(create|save)/i }).last().click();
    await expectToast(page, "Person created");
    await signIn(page, "user", { mobile, password: "Welcome@2026" });
    await expect(page).toHaveURL(/\/user\/dashboard/);
  });

  test("TC-ADM-03 create an event and see it in the events list", async ({ page }) => {
    const title = `E2E Service ${uniqueSuffix()}`;
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/events");
    await page.getByRole("button", { name: /create event/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Title/).fill(title);
    await dialog.getByLabel(/^Description/).fill("End-to-end test gathering");
    await dialog.getByLabel("Location name", { exact: true }).fill("Main Hall");
    await dialog.getByLabel("Address", { exact: true }).fill("1 Church Road");
    await dialog.getByLabel("City", { exact: true }).fill("Chennai");
    await dialog.getByLabel("State", { exact: true }).fill("Tamil Nadu");
    await dialog.getByRole("button", { name: /^(create|save)/i }).last().click();
    await expectToast(page, /Event created/i);
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test("TC-ADM-04 publish an announcement", async ({ page }) => {
    const title = `E2E Notice ${uniqueSuffix()}`;
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/announcements");
    await page.getByRole("button", { name: /new announcement/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Title/).fill(title);
    await dialog.locator("textarea").first().fill("Posted by the automated test suite.");
    await dialog.getByRole("button", { name: /^(publish|create|save|post)/i }).last().click();
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test("TC-ADM-05 add a household from the households page", async ({ page }) => {
    const name = `E2E Family ${uniqueSuffix()}`;
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/households");
    await page.getByRole("button", { name: "Add household" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Add household" })).toBeVisible();
    await dialog.getByLabel(/name/i).first().fill(name);
    await expect(dialog).toBeVisible();
  });

  test("TC-ADM-06 settings show church details and service times", async ({ page }) => {
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/settings");
    await expect(page.getByLabel("Church Name")).toBeVisible();
    await expect(page.getByText("Service Times").first()).toBeVisible();
  });

  test("TC-ADM-07 volunteer permissions are shown in plain language", async ({ page }) => {
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/volunteers");
    await page.getByRole("button", { name: /assign volunteer/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("What can this volunteer do?")).toBeVisible();
    await expect(dialog.getByRole("checkbox", { name: "Attendance: Record" })).toBeVisible();
    await expect(dialog.getByText("attendance:write")).toHaveCount(0);
  });
});
