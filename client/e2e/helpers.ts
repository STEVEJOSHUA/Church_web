import { expect, type Page } from "@playwright/test";

export const ADMIN = { mobile: process.env.E2E_ADMIN_MOBILE || "9000000000", password: process.env.E2E_ADMIN_PASSWORD || "" };
export const MEMBER = { mobile: process.env.E2E_MEMBER_MOBILE || "9000000001", password: process.env.E2E_MEMBER_PASSWORD || "Member@1234" };
export const VOLUNTEER = { mobile: process.env.E2E_VOLUNTEER_MOBILE || "9000000002", password: process.env.E2E_VOLUNTEER_PASSWORD || "Volunteer@1234" };

export const uniqueSuffix = () => `${Date.now()}`.slice(-6);
export const uniqueMobile = () => `98${`${Date.now()}`.slice(-8)}`;

export async function signIn(page: Page, portal: "admin" | "user" | "volunteer", creds: { mobile: string; password: string }) {
  if (!creds.password) throw new Error(`Set the ${portal.toUpperCase()} password environment variable for end-to-end tests`);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/${portal}/login`);
  await page.getByLabel("Mobile or email").fill(creds.mobile);
  await page.getByLabel("Password").fill(creds.password);
  await page.locator("form button[type=submit]:visible").click();
  await page.waitForURL((url) => !url.pathname.includes("/login"));
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

export function collectApiErrors(page: Page) {
  const errors: string[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 500) errors.push(`${r.status()} ${r.url()}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}
