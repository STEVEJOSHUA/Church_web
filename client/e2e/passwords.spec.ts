import { expect, test } from "@playwright/test";
import { ADMIN, MEMBER, signIn } from "./helpers";

test.describe("password sign-in", () => {
  test("TC-PWD-01 admin reveals a member's password and the member signs in with it", async ({ page }) => {
    await signIn(page, "admin", ADMIN);
    await page.goto("/admin/passwords");
    await expect(page.getByRole("heading", { level: 1, name: "Passwords" })).toBeVisible();

    const create = page.getByRole("button", { name: /Create passwords for/ });
    if (await create.isVisible()) {
      await create.click();
      await expect(create).toBeHidden();
    }

    await page.getByLabel("Search accounts").fill(MEMBER.mobile);
    const row = page.getByTestId("password-row").filter({ hasText: MEMBER.mobile });
    await row.getByRole("button", { name: "Reset" }).click();
    await page.getByRole("button", { name: "Reset password" }).click();
    const shown = row.getByLabel(/^Password for /);
    await expect(shown).toHaveText(/^[a-z]{4}\d{4}$/);
    const password = (await shown.textContent())!.trim();

    await row.getByRole("button", { name: "Hide" }).click();
    await row.getByRole("button", { name: "Show" }).click();
    await expect(row.getByLabel(/^Password for /)).toHaveText(password);
    await expect(page.getByLabel("Password access log")).toContainText("viewed the password of");

    await page.evaluate(() => localStorage.clear());
    await page.goto("/user/login");
    await page.getByRole("button", { name: "Sign in with a password instead" }).click();
    await page.getByLabel("Mobile or email").fill(MEMBER.mobile);
    await page.getByLabel("Password", { exact: true }).fill("wrong-pass");
    await page.locator("form button[type=submit]:visible").click();
    await expect(page.getByText("Incorrect mobile number, email or password.")).toBeVisible();

    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.locator("form button[type=submit]:visible").click();
    await page.waitForURL((url) => !url.pathname.includes("/login"));
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "temporary password" }).first()).toBeVisible();
  });

  test("TC-PWD-02 the sign-in screen switches between code and password", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Sign in with a password instead" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Use a one-time code instead" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  });
});
