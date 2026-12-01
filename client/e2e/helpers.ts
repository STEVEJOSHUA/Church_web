import { expect, type Page } from "@playwright/test";

export const ADMIN = { mobile: process.env.E2E_ADMIN_MOBILE || "9000000000" };
export const MEMBER = { mobile: process.env.E2E_MEMBER_MOBILE || "9000000001" };
export const VOLUNTEER = { mobile: process.env.E2E_VOLUNTEER_MOBILE || "9000000002" };
export const API_URL = (process.env.E2E_API_URL || "http://127.0.0.1:8050/api").replace(/\/$/, "");

export const uniqueSuffix = () => `${Date.now()}`.slice(-6);
export const uniqueMobile = () => `98${`${Date.now()}`.slice(-8)}`;

export async function requestCodeOnPage(page: Page, portal: "admin" | "user" | "volunteer", identifier: string) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/${portal}/login`);
  await page.getByLabel("Mobile or email").fill(identifier);
  await page.locator("form button[type=submit]:visible").click();
  await expect(page.getByLabel("One-time code").first()).toBeVisible();
}

export async function readDevCode(page: Page, identifier: string): Promise<string> {
  const res = await page.request.get(`${API_URL}/auth/dev/otp`, { params: { identifier } });
  if (!res.ok()) throw new Error("No development code available: run the API with ENVIRONMENT=development and OTP_DELIVERY_MODE=console");
  return (await res.json()).data.code as string;
}

export async function enterCode(page: Page, code: string) {
  await page.getByLabel("One-time code").first().pressSequentially(code);
  await page.locator("form button[type=submit]:visible").click();
}

export async function signIn(page: Page, portal: "admin" | "user" | "volunteer", creds: { mobile: string }) {
  await requestCodeOnPage(page, portal, creds.mobile);
  await enterCode(page, await readDevCode(page, creds.mobile));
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
