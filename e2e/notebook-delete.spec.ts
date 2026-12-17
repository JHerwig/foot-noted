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
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name, owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

const exists = async (id: string) => {
  const { data } = await adminClient().from("notebooks").select("id").eq("id", id);
  return (data ?? []).length > 0;
};

test("a confirmed deletion removes the notebook, and the last one brings back the empty state", async ({
  page,
}) => {
  const user = await createTestUser();
  const id = await createNotebookFor(user, "Wird gelöscht");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Wird gelöscht löschen" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("„Wird gelöscht“");
  await expect(page.getByRole("alertdialog")).toContainText("unwiderruflich");
  await page.getByRole("button", { name: "Notebook löschen", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();
  expect(await exists(id)).toBe(false);
});

test("cancelling or pressing Esc deletes nothing", async ({ page }) => {
  const user = await createTestUser();
  const id = await createNotebookFor(user, "Bleibt bestehen");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Bleibt bestehen löschen" }).click();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await page.getByRole("button", { name: "Bleibt bestehen löschen" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await expect(page.getByRole("link", { name: "Bleibt bestehen öffnen" })).toBeVisible();
  expect(await exists(id)).toBe(true);
});

test("only the chosen notebook is deleted", async ({ page }) => {
  const user = await createTestUser();
  const keep = await createNotebookFor(user, "Eins");
  const gone = await createNotebookFor(user, "Zwei");
  await signInAs(page, user);

  await page.getByRole("button", { name: "Zwei löschen" }).click();
  await page.getByRole("button", { name: "Notebook löschen", exact: true }).click();

  await expect(page.getByRole("link", { name: "Zwei öffnen" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Eins öffnen" })).toBeVisible();
  expect(await exists(keep)).toBe(true);
  expect(await exists(gone)).toBe(false);
});

test("the delete button is a comfortable touch target", async ({ page }) => {
  const user = await createTestUser();
  await createNotebookFor(user, "Tippbar");
  await signInAs(page, user);

  const box = await page.getByRole("button", { name: "Tippbar löschen" }).boundingBox();

  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
});
