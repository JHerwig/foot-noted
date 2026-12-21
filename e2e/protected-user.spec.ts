import { expect, test, type Page } from "@playwright/test";
import {
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
  type TestUser,
} from "../src/test-support/supabase";
import { signIn } from "./support/sign-in";
import { signInWithoutForm } from "./support/session";

test.afterAll(deleteCreatedUsers);

const NEW_PASSWORD = "a-brand-new-password";

// Waits for the opposite button, so that the change is saved before the next step.
async function toggleProtection(page: Page, user: TestUser, from: string, to: string) {
  await page.goto("/users");
  const row = page.getByRole("listitem").filter({ hasText: user.username }).first();
  await row.getByRole("button", { name: from }).click();
  await expect(row.getByRole("button", { name: to })).toBeVisible();
}

test("an admin protects a user, who then cannot change the password until it is lifted", async ({
  browser,
  baseURL,
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  await signIn(page);
  await toggleProtection(
    page,
    user,
    `${user.username} schützen`,
    `Schutz für ${user.username} aufheben`,
  );
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: user.username })
      .first()
      .getByRole("img", { name: "geschützt" }),
  ).toBeVisible();

  const userContext = await browser.newContext({ baseURL });
  const userPage = await userContext.newPage();
  await signInWithoutForm(userPage, user);
  await userPage.goto("/profile");

  await expect(userPage.getByLabel("E-Mail-Adresse")).toBeDisabled();
  await expect(userPage.getByLabel("Aktuelles Passwort")).toBeDisabled();
  await expect(userPage.getByLabel("Neues Passwort")).toBeDisabled();
  const change = userPage.getByRole("button", { name: "Passwort ändern", exact: true });
  // Playwright treats aria-disabled as not actionable, but a real finger can tap it.
  if (isMobile) await change.tap({ force: true });
  else await change.focus();
  await expect(userPage.getByRole("tooltip")).toContainText("Passwort kann nicht geändert werden");

  const client = await signedInClient(user);
  const { error } = await client.auth.updateUser({ password: NEW_PASSWORD });
  expect(error).not.toBeNull();
  await expect(signedInClient(user)).resolves.toBeDefined();

  await toggleProtection(
    page,
    user,
    `Schutz für ${user.username} aufheben`,
    `${user.username} schützen`,
  );
  await userPage.goto("/profile");
  await userPage.getByLabel("Aktuelles Passwort").fill(user.password);
  await userPage.getByLabel("Neues Passwort").fill(NEW_PASSWORD);
  await userPage.getByRole("button", { name: "Passwort ändern", exact: true }).click();
  await expect(userPage.getByText("Dein Passwort ist geändert.")).toBeVisible();
  await userContext.close();
});
