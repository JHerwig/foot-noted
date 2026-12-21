import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "../src/test-support/supabase";
import { insertPdfSource } from "./support/pdf-files";
import { signInWithoutForm } from "./support/session";
import { createNotebook } from "./support/sources";

test.afterAll(deleteCreatedUsers);

async function signInAs(page: Page, user: TestUser) {
  await signInWithoutForm(page, user);
  await page.goto("/profile");
}

const openDialog = (page: Page) => page.getByRole("button", { name: "Konto löschen" }).click();

test("cancelling or pressing Esc deletes nothing", async ({ page }) => {
  const user = await createTestUser();
  await signInAs(page, user);

  await openDialog(page);
  await expect(page.getByRole("alertdialog")).toContainText("unwiderruflich gelöscht");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await openDialog(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Profil" })).toBeVisible();
  const { data } = await adminClient().from("profiles").select("id").eq("id", user.id);
  expect(data).toHaveLength(1);
});

test("a confirmed deletion removes the account and signs out", async ({ page }) => {
  const user = await createTestUser();
  await signInAs(page, user);

  await openDialog(page);
  await page.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page).toHaveURL(/\/login$/);

  const { data } = await adminClient().from("profiles").select("id").eq("id", user.id);
  expect(data).toHaveLength(0);

  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByText("Benutzername oder Passwort stimmt nicht.")).toBeVisible();

  await page.goto("/notebooks");
  await expect(page).toHaveURL(/\/login$/);
});

for (const [label, options, reason] of [
  ["a protected account", { isProtected: true }, "geschützt"],
  ["an admin", { role: "admin" as const }, "Admin-Konto"],
] as const) {
  test(`${label} cannot delete itself and is told why`, async ({ page, isMobile }) => {
    const user = await createTestUser(options);
    await signInAs(page, user);

    const button = page.getByRole("button", { name: "Konto löschen" });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    if (isMobile) await button.tap({ force: true });
    else await button.focus();
    await expect(page.getByRole("tooltip")).toContainText(reason);
    await expect(page.getByRole("alertdialog")).toBeHidden();

    const { data } = await adminClient().from("profiles").select("id").eq("id", user.id);
    expect(data).toHaveLength(1);
  });
}

test("the delete button sits in its own danger zone below the cards", async ({ page }) => {
  const user = await createTestUser();
  await signInAs(page, user);

  const dangerZone = page.getByRole("region", { name: "Danger Zone" });
  await expect(dangerZone).toContainText("unwiderruflich gelöscht");
  await expect(dangerZone.getByRole("button", { name: "Konto löschen" })).toBeVisible();

  const cardsBottom = (await page.getByText("Passwort ändern").first().boundingBox())?.y ?? 0;
  const zoneTop = (await dangerZone.boundingBox())?.y ?? 0;
  expect(zoneTop).toBeGreaterThan(cardsBottom);
});

test("a confirmed deletion also removes the files in the bucket", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertPdfSource(user, notebookId, "Vertrag.pdf", ["Eine Seite."]);
  await signInAs(page, user);

  await openDialog(page);
  await page.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await expect
    .poll(async () => (await adminClient().storage.from("sources").list(user.id)).data)
    .toHaveLength(0);
});
