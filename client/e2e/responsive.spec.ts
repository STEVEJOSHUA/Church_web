import { test } from "@playwright/test";
import { ADMIN, expectNoHorizontalScroll, signIn } from "./helpers";

const VIEWPORTS = [
  { name: "iPhone SE", width: 320, height: 568 },
  { name: "Android phone", width: 360, height: 780 },
  { name: "iPhone 14", width: 390, height: 844 },
  { name: "Phone landscape", width: 844, height: 390 },
  { name: "iPad", width: 768, height: 1024 },
  { name: "iPad landscape", width: 1180, height: 820 },
  { name: "Laptop", width: 1366, height: 768 },
  { name: "Full HD", width: 1920, height: 1080 },
  { name: "4K", width: 3840, height: 2160 },
];

const ADMIN_PAGES = ["dashboard", "people", "households", "groups", "events", "attendance", "tasks", "volunteers", "passwords", "settings"];

test.describe("responsive layout", () => {
  test("TC-RES-01 public pages fit every screen size", async ({ page }) => {
    test.setTimeout(180_000);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      for (const path of ["/", "/admin/login", "/privacy", "/terms"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await expectNoHorizontalScroll(page);
      }
    }
  });

  test("TC-RES-02 admin pages fit every screen size", async ({ page }) => {
    test.setTimeout(480_000);
    await signIn(page, "admin", ADMIN);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      for (const p of ADMIN_PAGES) {
        await page.goto(`/admin/${p}`);
        await page.waitForLoadState("networkidle");
        await expectNoHorizontalScroll(page);
      }
    }
  });
});
