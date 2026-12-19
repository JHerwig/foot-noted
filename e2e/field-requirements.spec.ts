import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/sign-in";

const INFO_BUTTON = "Anforderungen für dieses Feld";

// The info button sits in the same wrapper as the input it belongs to.
function infoButtonOf(page: Page, inputId: string) {
  return page.locator(`div:has(> #${inputId})`).getByRole("button", { name: INFO_BUTTON });
}

async function expectRequirementsCanBeOpenedAndClosed(page: Page, inputId: string) {
  await infoButtonOf(page, inputId).click();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
}

test("every field with requirements explains them on click and tap", async ({ page }) => {
  await page.goto("/register");
  await expectRequirementsCanBeOpenedAndClosed(page, "username");
  await expectRequirementsCanBeOpenedAndClosed(page, "password");

  await signIn(page);
  await page.goto("/profile");
  await expectRequirementsCanBeOpenedAndClosed(page, "newPassword");
  await expectRequirementsCanBeOpenedAndClosed(page, "email");
});

test("the requirements also show on hover", async ({ page, isMobile }) => {
  test.skip(isMobile, "There is no hover on a touch screen");
  await page.goto("/register");

  await infoButtonOf(page, "password").hover();

  await expect(page.getByRole("tooltip")).toBeVisible();
});

test("the requirements are reachable by keyboard", async ({ page }) => {
  await page.goto("/register");

  await page.getByLabel("Passwort").focus();
  await page.keyboard.press("Tab");

  await expect(infoButtonOf(page, "password")).toBeFocused();
  await expect(page.getByRole("tooltip")).toBeVisible();
});

test("a password that is too short or too long is refused with a short error", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Benutzername").fill("requirements.check");

  await page.getByLabel("Passwort").fill("short");
  await page.getByRole("button", { name: "Registrieren", exact: true }).click();
  await expect(page.getByText("Das Passwort braucht mindestens 8 Zeichen.")).toBeVisible();

  await page.getByLabel("Passwort").fill("ä".repeat(37));
  await page.getByRole("button", { name: "Registrieren", exact: true }).click();
  await expect(page.getByText("Das Passwort ist zu lang.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
});
