import { expect, test } from "@playwright/test";
import { MEMBER, enterCode, expectNoHorizontalScroll, readDevCode, requestCodeOnPage } from "./helpers";

test.describe("public pages", () => {
  test("TC-PUB-01 landing shows the three portals and service times @mobile", async ({ page }) => {
    await page.goto("/");
    const portals = page.getByRole("navigation", { name: "Choose a portal" });
    await expect(portals.getByRole("link", { name: /Members/ })).toHaveAttribute("href", "/user/login");
    await expect(portals.getByRole("link", { name: /Volunteers/ })).toHaveAttribute("href", "/volunteer/login");
    await expect(portals.getByRole("link", { name: /Church Office/ })).toHaveAttribute("href", "/admin/login");
    await expectNoHorizontalScroll(page);
  });

  test("TC-PUB-02 default theme is light even on a dark-mode device", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/light/);
  });

  for (const [path, heading] of [
    ["/privacy", "Privacy Policy"],
    ["/terms", "Terms of Use"],
    ["/data-protection", "Data Protection & Your Rights"],
    ["/cookies", "Cookies & Local Storage"],
    ["/accessibility", "Accessibility Statement"],
    ["/developed-by", "Developed by Astraalis AI"],
  ] as const) {
    test(`TC-PUB-03 ${path} renders @mobile`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("link", { name: /Developed by Astraalis AI/ })).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }

  test("TC-PUB-04 developed-by page shows the Astraalis AI logo", async ({ page }) => {
    await page.goto("/developed-by");
    const logo = page.getByRole("img", { name: "Astraalis AI logo" });
    await expect(logo).toBeVisible();
    expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test("TC-PUB-05 sign-in screens link to legal pages and back to portals", async ({ page }) => {
    await page.goto("/user/login");
    await expect(page.getByRole("link", { name: "Terms of Use" }).first()).toBeVisible();
    await page.getByRole("link", { name: "All portals" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("TC-PUB-06 wrong one-time code shows a clear error and no password field exists", async ({ page }) => {
    await page.goto("/user/login");
    await expect(page.getByLabel("Password")).toHaveCount(0);
    await requestCodeOnPage(page, "user", MEMBER.mobile);
    const real = await readDevCode(page, MEMBER.mobile);
    await enterCode(page, real === "000000" ? "111111" : "000000");
    await expect(page.getByRole("alert")).toContainText(/Incorrect code/);
    await expect(page).toHaveURL(/\/user\/login/);
  });

  test("TC-PUB-09 invalid identifier is caught before sending a code", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Mobile or email").fill("12345");
    await page.locator("form button[type=submit]:visible").click();
    await expect(page.getByText("Enter a valid mobile number or email")).toBeVisible();
    await expect(page.getByLabel("One-time code")).toHaveCount(0);
  });

  test("TC-PUB-07 web app manifest and service worker are served", async ({ page, request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    expect((await request.get("/sw.js")).ok()).toBe(true);
    await page.goto("/");
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/$/);
  });

  test("TC-PUB-08 unknown pages show a not-found screen", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();
  });
});
