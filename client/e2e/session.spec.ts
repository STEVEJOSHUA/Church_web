import { expect, test } from "@playwright/test";
import { ADMIN, API_URL, MEMBER, enterCode, readDevCode, signIn, uniqueMobile, uniqueSuffix } from "./helpers";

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

test.describe("people search", () => {
  test("TC-PEO-11 search finds people by name, member ID and mobile; phone filter reads the mobile", async ({ page }) => {
    await signIn(page, "admin", ADMIN);
    const suffix = uniqueSuffix();
    const mobile = uniqueMobile();
    const token = await page.evaluate(() => localStorage.getItem("access_token"));
    const res = await page.request.post(`${API_URL}/people`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { firstName: `Findme${suffix}`, lastName: "Searchtest", gender: "female", birthDate: "1995-01-01", maritalStatus: "single", mobilePhone: mobile, role: "head", joinDate: "2026-01-01", address: { street: "", city: "", state: "", zip: "" } },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
    const memberId = (await res.json()).data.memberId as string;

    await page.goto("/admin/people");
    const search = page.getByLabel("Search people");
    const phone = page.getByLabel("Filter by phone number");
    const box = await search.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(200);
    const rows = page.locator("tbody tr");
    const target = rows.filter({ hasText: `Findme${suffix}` });

    await phone.fill(`+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`);
    await expect(target).toHaveCount(1);
    await expect(rows).toHaveCount(1);
    await phone.fill("");

    await search.fill(`findme${suffix} searchtest`);
    await expect(target).toHaveCount(1);
    await search.fill(memberId.toLowerCase());
    await expect(target).toHaveCount(1);
    await search.fill(mobile.slice(-6));
    await expect(target).toHaveCount(1);
  });
});
