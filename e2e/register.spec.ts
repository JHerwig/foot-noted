import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminClient } from "../src/test-support/supabase";

const PASSWORD = "e2e-correct-horse";
const usernamePrefix = "e2e-reg-";

async function removeTestAccounts() {
  const admin = adminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const stale = data.users.filter((user) => user.email?.startsWith(usernamePrefix));
  await Promise.all(stale.map((user) => admin.auth.admin.deleteUser(user.id)));
}

test.afterAll(removeTestAccounts);

const uniqueUsername = () => `${usernamePrefix}${randomUUID().slice(0, 8)}`;

async function fillAndSubmit(page: Page, username: string, password: string) {
  await page.goto("/register");
  await page.getByLabel("Benutzername").fill(username);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Registrieren", exact: true }).click();
}

test("a new account is created and signed in", async ({ page }) => {
  await fillAndSubmit(page, uniqueUsername(), PASSWORD);

  await expect(page).toHaveURL(/\/notebooks$/);
});

test("invalid input is explained at the field and creates nothing", async ({ page }) => {
  await fillAndSubmit(page, "ab", "short");

  await expect(page.getByText("Der Benutzername braucht mindestens 3 Zeichen.")).toBeVisible();
  await expect(page.getByText("Das Passwort braucht mindestens 8 Zeichen.")).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
});

test("a username that is taken is refused", async ({ browser, page }) => {
  const username = uniqueUsername();
  await fillAndSubmit(page, username, PASSWORD);
  await expect(page).toHaveURL(/\/notebooks$/);

  const other = await (await browser.newContext()).newPage();
  await fillAndSubmit(other, username, PASSWORD);

  await expect(other.getByText("Dieser Benutzername ist bereits vergeben.")).toBeVisible();
  await other.context().close();
});

for (const name of ["Registrieren", "Passwort zurücksetzen"]) {
  test(`"${name}" is disabled on the login screen and explains why`, async ({ page }) => {
    await page.goto("/login");
    const button = page.getByRole("button", { name });

    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveCSS("opacity", "0.5");
    await expect(button).toHaveCSS("cursor", "not-allowed");

    await button.focus();
    await expect(page.getByRole("tooltip")).toHaveText("In Entwicklung...");

    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();

    const backgroundBefore = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
    await button.hover();
    await expect(page.getByRole("tooltip")).toBeVisible();
    const backgroundHovered = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(backgroundHovered).toBe(backgroundBefore);

    await button.click({ force: true });
    await expect(page).toHaveURL(/\/login$/);
  });
}
