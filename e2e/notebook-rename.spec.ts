import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "../src/test-support/supabase";

test.afterAll(deleteCreatedUsers);

async function signInAs(page: Page, user: TestUser) {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
}

async function createNotebookFor(user: TestUser, name: string) {
  const { error } = await adminClient().from("notebooks").insert({ name, owner_id: user.id });
  if (error) throw error;
}

test("a notebook can be renamed, and the card shows the new name", async ({ page }) => {
  const user = await createTestUser();
  await createNotebookFor(user, "Alter Name");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Alter Name umbenennen" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Alter Name");
  await page.getByLabel("Name", { exact: true }).fill("  Neuer Name ");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();

  await expect(page.getByRole("link", { name: "Neuer Name öffnen" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Alter Name öffnen" })).toBeHidden();
  await page.reload();
  await expect(page.getByRole("link", { name: "Neuer Name öffnen" })).toBeVisible();
});

test("an invalid name is explained and the old name stays", async ({ page }) => {
  const user = await createTestUser();
  await createNotebookFor(user, "Bleibt");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Bleibt umbenennen" }).click();
  await page.getByLabel("Name", { exact: true }).fill("   ");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Bitte gib einen Namen ein.")).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("a".repeat(81));
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Der Name darf höchstens 80 Zeichen lang sein.")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("link", { name: "Bleibt öffnen" })).toBeVisible();
});

test("cancelling the dialog renames nothing", async ({ page }) => {
  const user = await createTestUser();
  await createNotebookFor(user, "Unverändert");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Unverändert umbenennen" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Anders");
  await page.getByRole("button", { name: "Abbrechen" }).click();

  await expect(page.getByRole("link", { name: "Unverändert öffnen" })).toBeVisible();
});

test("the rename button is a comfortable touch target", async ({ page }) => {
  const user = await createTestUser();
  await createNotebookFor(user, "Groß genug");
  await signInAs(page, user);

  const box = await page.getByRole("button", { name: "Groß genug umbenennen" }).boundingBox();

  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
});
