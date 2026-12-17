import { expect, test } from "@playwright/test";
import { signIn } from "./support/sign-in";

const signInButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Anmelden", exact: true });

test("a protected page without a session leads to the login", async ({ page }) => {
  await page.goto("/profile");

  await expect(page).toHaveURL(/\/login$/);
});

test("empty and whitespace-only input does not sign in and names the field", async ({ page }) => {
  await page.goto("/login");

  await signInButton(page).click();
  await expect(page.getByText("Bitte gib einen Benutzernamen ein.")).toBeVisible();
  await expect(page.getByText("Bitte gib ein Passwort ein.")).toBeVisible();

  await page.getByLabel("Benutzername").fill("   ");
  await page.getByLabel("Passwort").fill("secret");
  await signInButton(page).click();
  await expect(page.getByText("Bitte gib einen Benutzernamen ein.")).toBeVisible();
  await expect(page.getByText("Bitte gib ein Passwort ein.")).toBeHidden();
  await expect(page).toHaveURL(/\/login$/);
});

test("non-empty input signs in, and the session survives a reload", async ({ page }) => {
  await signIn(page);

  await page.reload();

  await expect(page).toHaveURL(/\/notebooks$/);
});

test("the session cookie is HttpOnly", async ({ page, context }) => {
  await signIn(page);

  const cookies = await context.cookies();

  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((cookie) => cookie.httpOnly && cookie.sameSite === "Lax")).toBe(true);
});

test("after logging out protected pages are not reachable any more", async ({ page, isMobile }) => {
  await signIn(page);

  if (isMobile) await page.getByRole("button", { name: "Mehr" }).click();
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/notebooks");
  await expect(page).toHaveURL(/\/login$/);
});
