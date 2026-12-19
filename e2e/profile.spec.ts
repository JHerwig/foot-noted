import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers, type TestUser } from "../src/test-support/supabase";

test.afterAll(deleteCreatedUsers);

async function signInAs(page: Page, user: TestUser, password = user.password) {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
  await page.goto("/profile");
}

async function reveal(page: Page, name: string, isMobile: boolean) {
  const trigger = page.getByRole("button", { name });
  // Playwright treats aria-disabled as not actionable, but a real finger can tap it.
  if (isMobile) await trigger.tap({ force: true });
  else await trigger.focus();
  return trigger;
}

test("the e-mail address can be saved, changed and removed", async ({ page }) => {
  await signInAs(page, await createTestUser());
  const email = page.getByLabel("E-Mail-Adresse");

  await email.fill("not-an-address");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Bitte gib eine gültige E-Mail-Adresse ein.")).toBeVisible();

  await email.fill("Max@Example.com");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Die E-Mail-Adresse ist gespeichert.")).toBeVisible();
  await page.reload();
  await expect(email).toHaveValue("max@example.com");

  await email.fill("");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Die E-Mail-Adresse ist gespeichert.")).toBeVisible();
  await page.reload();
  await expect(email).toHaveValue("");
});

test("the password changes only with the right current password", async ({
  page,
  browser,
  baseURL,
}) => {
  const user = await createTestUser();
  await signInAs(page, user);
  const change = () => page.getByRole("button", { name: "Passwort ändern", exact: true });

  await page.getByLabel("Aktuelles Passwort").fill("not-the-password");
  await page.getByLabel("Neues Passwort").fill("a-brand-new-password");
  await change().click();
  await expect(page.getByText("Das aktuelle Passwort stimmt nicht.")).toBeVisible();

  await page.getByLabel("Aktuelles Passwort").fill(user.password);
  await page.getByLabel("Neues Passwort").fill("short");
  await change().click();
  await expect(page.getByText("Das Passwort braucht mindestens 8 Zeichen.")).toBeVisible();

  await page.getByLabel("Aktuelles Passwort").fill(user.password);
  await page.getByLabel("Neues Passwort").fill("a-brand-new-password");
  await change().click();
  await expect(page.getByText("Dein Passwort ist geändert.")).toBeVisible();

  const fresh = await browser.newContext({ baseURL });
  await signInAs(await fresh.newPage(), user, "a-brand-new-password");
  await fresh.close();
});

test("a protected account cannot change its credentials and is told why", async ({
  page,
  isMobile,
}) => {
  await signInAs(page, await createTestUser({ isProtected: true }));

  await expect(page.getByLabel("E-Mail-Adresse")).toBeDisabled();
  await expect(page.getByLabel("Aktuelles Passwort")).toBeDisabled();
  await expect(page.getByLabel("Neues Passwort")).toBeDisabled();

  const save = await reveal(page, "Speichern", isMobile);
  await expect(save).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("tooltip")).toContainText(
    "E-Mail-Adresse kann nicht geändert werden",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();

  await reveal(page, "Passwort ändern", isMobile);
  await expect(page.getByRole("tooltip")).toContainText("Passwort kann nicht geändert werden");
});

test("verification and reset are visible but not available", async ({ page, isMobile }) => {
  await signInAs(page, await createTestUser());

  for (const name of ["E-Mail verifizieren", "Passwort zurücksetzen"]) {
    const button = await reveal(page, name, isMobile);
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByRole("tooltip")).toContainText("noch nicht verfügbar");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();
  }
});
