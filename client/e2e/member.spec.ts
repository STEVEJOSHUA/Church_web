import { expect, test } from "@playwright/test";
import { MEMBER, VOLUNTEER, collectApiErrors, expectNoHorizontalScroll, expectToast, signIn, uniqueSuffix } from "./helpers";

test.describe("members and volunteers", () => {
  test("TC-MEM-01 every member page loads without errors @mobile", async ({ page }) => {
    const errors = collectApiErrors(page);
    await signIn(page, "user", MEMBER);
    for (const p of ["dashboard", "household", "family-tree", "announcements", "events", "tasks", "blessings", "attendance", "groups", "profile"]) {
      await page.goto(`/user/${p}`);
      await page.waitForLoadState("networkidle");
      await expectNoHorizontalScroll(page);
    }
    expect(errors).toEqual([]);
  });

  test("TC-MEM-02 submit a prayer request", async ({ page }) => {
    const message = `Please pray for our family ${uniqueSuffix()}`;
    await signIn(page, "user", MEMBER);
    await page.goto("/user/blessings");
    await page.locator("textarea").first().fill(message);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expectToast(page, /submitted/i);
    await expect(page.getByText(message).first()).toBeVisible();
  });

  test("TC-MEM-03 RSVP to an upcoming event", async ({ page }) => {
    await signIn(page, "user", MEMBER);
    await page.goto("/user/events");
    const rsvp = page.getByRole("button", { name: /rsvp|attend|going/i }).first();
    if (await rsvp.count()) {
      await rsvp.click();
      await expectToast(page, /RSVP/i);
    }
  });

  test("TC-MEM-04 member cannot open the church office", async ({ page }) => {
    await signIn(page, "user", MEMBER);
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("TC-MEM-05 profile offers notifications and explains code sign-in", async ({ page }) => {
    await signIn(page, "user", MEMBER);
    await page.goto("/user/profile");
    await expect(page.getByText("This device", { exact: true })).toBeVisible();
    await expect(page.getByRole("switch", { name: /notifications on or off/i })).toBeVisible();
    await expect(page.getByText("How you sign in", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Current password")).toHaveCount(0);
  });

  test("TC-VOL-01 volunteer lands on an allowed area and sees only granted menus @mobile", async ({ page }) => {
    const errors = collectApiErrors(page);
    await signIn(page, "volunteer", VOLUNTEER);
    await expect(page).toHaveURL(/\/volunteer\/(attendance|dashboard|events|people)/);
    await page.goto("/volunteer/attendance");
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page);
    await page.goto("/volunteer/settings");
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});
