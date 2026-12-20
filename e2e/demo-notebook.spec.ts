import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { signInWithoutForm } from "./support/session";

// There is one shared demo for the whole database, so this spec runs alone in its own project
// after the others (see playwright.config.ts).
async function removeDemos() {
  const { error } = await adminClient().from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
}

test.beforeEach(removeDemos);
test.afterEach(removeDemos);
test.afterAll(deleteCreatedUsers);

const CREATE_CARD = "Demo Notebook für alle anlegen";

test("an admin creates the shared demo, which opens, and the card is gone afterwards", async ({
  page,
}) => {
  await signInWithoutForm(page, await createTestUser({ role: "admin" }));
  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();

  await page.getByRole("button", { name: CREATE_CARD }).click();

  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Demo", exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Alle Admins bearbeiten es");

  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(page.getByRole("button", { name: CREATE_CARD })).toBeHidden();
});

test("the card shows up above the notebooks of an admin and the demo comes first afterwards", async ({
  page,
}) => {
  const admin = await createTestUser({ role: "admin" });
  const owned = await adminClient()
    .from("notebooks")
    .insert({ name: "Privat", owner_id: admin.id });
  expect(owned.error).toBeNull();
  await signInWithoutForm(page, admin);

  const card = page.getByTestId("demo-card");
  const privateNotebook = page.getByRole("link", { name: "Privat öffnen" });
  await expect(card).toBeVisible();
  // First place of the grid: left of the notebook in the same row, or in a row above it.
  const [cardBox, notebookBox] = [await card.boundingBox(), await privateNotebook.boundingBox()];
  expect(cardBox && notebookBox && cardBox.y <= notebookBox.y && cardBox.x < notebookBox.x).toBe(
    true,
  );

  await card.getByRole("button", { name: CREATE_CARD }).click();
  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();

  const open = page.getByRole("link", { name: /öffnen$/ });
  await expect(open.first()).toHaveAccessibleName("Demo öffnen");
  await expect(open.nth(1)).toHaveAccessibleName("Privat öffnen");
});

test("another admin sees the shared demo with its badge and no card", async ({ page }) => {
  await signInWithoutForm(page, await createTestUser({ role: "admin" }));
  await page.getByRole("button", { name: CREATE_CARD }).click();
  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/);

  const context = await page.context().browser()!.newContext();
  const second = await context.newPage();
  await signInWithoutForm(second, await createTestUser({ role: "admin" }));

  await expect(second.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(second.locator("span").getByText("Demo", { exact: true })).toBeVisible();
  await expect(second.getByRole("button", { name: CREATE_CARD })).toBeHidden();
  await context.close();
});

test("an ordinary user is not offered the demo", async ({ page }) => {
  await signInWithoutForm(page, await createTestUser());

  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Demo Notebook/ })).toBeHidden();
});
