import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertPdfSource } from "./support/pdf-files";
import { signInWithoutForm } from "./support/session";

// The shared demo is one notebook for the whole database, so this spec runs alone in its singleton
// project (see playwright.config.ts).
async function removeDemos() {
  const { error } = await adminClient().from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
}

test.beforeEach(removeDemos);
test.afterEach(removeDemos);
test.afterAll(deleteCreatedUsers);

async function seedNotebook(ownerId: string, demoKind: "shared" | "copy" | null, name = "Demo") {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name, owner_id: ownerId, demo_kind: demoKind })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function notebookExists(id: string) {
  const { data } = await adminClient().from("notebooks").select("id").eq("id", id);
  return data?.length === 1;
}

test("an admin deletes the shared demo of another admin after the warning, a copy stays", async ({
  page,
  browser,
}) => {
  const owner = await createTestUser({ role: "admin" });
  const other = await createTestUser({ role: "admin" });
  const holder = await createTestUser();
  const demoId = await seedNotebook(owner.id, "shared");
  await insertPdfSource(owner, demoId, "Vertrag.pdf", ["Text."]);
  const copyId = await seedNotebook(holder.id, "copy");
  await insertPdfSource(holder, copyId, "Vertrag.pdf", ["Text."]);
  await signInWithoutForm(page, other);

  await page.getByRole("button", { name: "Demo löschen" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("note")).toContainText("Demo für alle Admins");
  await expect(dialog.getByRole("note")).toContainText("nicht mehr kopieren");
  await dialog.getByRole("button", { name: "Notebook löschen" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Demo Notebook für alle anlegen" })).toBeVisible();
  expect(await notebookExists(demoId)).toBe(false);
  const { data: files } = await adminClient().storage.from("sources").list(`${owner.id}/${demoId}`);
  expect(files).toEqual([]);

  expect(await notebookExists(copyId)).toBe(true);
  const context = await browser.newContext();
  const holderPage = await context.newPage();
  await signInWithoutForm(holderPage, holder);
  await expect(holderPage.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(holderPage.getByRole("button", { name: "Demo Notebook kopieren" })).toBeHidden();
  await context.close();
});

test("the offer to copy disappears for users when the demo is deleted", async ({
  page,
  browser,
}) => {
  const owner = await createTestUser({ role: "admin" });
  const user = await createTestUser();
  await seedNotebook(owner.id, "shared");
  const context = await browser.newContext();
  const userPage = await context.newPage();
  await signInWithoutForm(userPage, user);
  await expect(userPage.getByRole("button", { name: "Demo Notebook kopieren" })).toBeVisible();
  await signInWithoutForm(page, owner);

  await page.getByRole("button", { name: "Demo löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Notebook löschen" }).click();
  await expect(page.getByRole("button", { name: "Demo Notebook für alle anlegen" })).toBeVisible();

  await userPage.reload();
  await expect(userPage.getByRole("button", { name: "Demo Notebook kopieren" })).toBeHidden();
  await context.close();
});

test("an ordinary notebook and the copy of a user get the normal question without a warning", async ({
  page,
}) => {
  const user = await createTestUser();
  await seedNotebook(user.id, "copy");
  await seedNotebook(user.id, null, "Mein Notebook");
  await signInWithoutForm(page, user);

  for (const name of ["Demo", "Mein Notebook"]) {
    await page.getByRole("button", { name: `${name} löschen` }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByText("Notebook löschen?")).toBeVisible();
    await expect(dialog.getByRole("note")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog).toBeHidden();
  }
});
