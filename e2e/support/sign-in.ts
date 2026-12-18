import { expect, type Page } from "@playwright/test";

// Until M2 any non-empty input signs in as the placeholder user.
export async function signIn(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill("e2e");
  await page.getByLabel("Passwort").fill("e2e-password");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
}
