import { expect, test } from "@playwright/test";
import { ADMIN, MEMBER, enterCode, readDevCode, signIn } from "./helpers";

test.describe("people actions and shared sign-in", () => {
  test("TC-PEO-10 row menu opens only the chosen action; details come from View details", async ({ page }) => {
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/people");
    const row = page.locator("tbody tr").first();
    await expect(row).toBeVisible();

    await row.locator("td").nth(1).click();
    await expect(page.getByText("Directory details (read-only)")).toHaveCount(0);

    await row.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: "Edit Person" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(page.getByText("Directory details (read-only)")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await row.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: "View details" }).click();
    await expect(page.getByText("Directory details (read-only)")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(1);
  });

  test("TC-AUTH-10 signing in as someone else in another tab moves the admin tab off admin pages", async ({ page, context }) => {
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/volunteers");
    await expect(page).toHaveURL(/\/admin\/volunteers/);

    const other = await context.newPage();
    await other.goto("/user/login");
    await other.getByLabel("Mobile or email").fill(MEMBER.mobile);
    await other.locator("form button[type=submit]:visible").click();
    await expect(other.getByLabel("One-time code").first()).toBeVisible();
    await enterCode(other, await readDevCode(other, MEMBER.mobile));
    await other.waitForURL((url) => url.pathname.startsWith("/user/") && !url.pathname.includes("/login"));

    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15000 });
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "another tab" }).first()).toBeVisible();
  });
});
