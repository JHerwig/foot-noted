import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "../src/test-support/pdf";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const BUCKET = "sources";

async function sourceWithFile(userId: string, notebookId: string, name: string) {
  const path = `${userId}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const { error } = await adminClient()
    .storage.from(BUCKET)
    .upload(path, Buffer.from(makePdf(["Text"])), { contentType: "application/pdf" });
  if (error) throw error;
  const id = await insertSource({ id: userId }, notebookId, {
    name,
    storage_path: path,
    page_count: 1,
  });
  return { id, path };
}

async function fileExists(path: string) {
  const folder = path.slice(0, path.lastIndexOf("/"));
  const { data, error } = await adminClient().storage.from(BUCKET).list(folder);
  if (error) throw error;
  return data.some((entry) => path.endsWith(`/${entry.name}`));
}

async function openDeleteDialog(page: Page, name: string) {
  await page
    .getByRole("button", { name: `${name} löschen` })
    .filter({ visible: true })
    .click();
  return page.getByRole("alertdialog");
}

async function setUp(page: Page, isMobile: boolean, sourceName: string) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  const source = await sourceWithFile(user.id, notebookId, sourceName);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);
  return { ...source, notebookId };
}

test("cancelling and Esc delete nothing", async ({ page, isMobile }) => {
  const { id, path } = await setUp(page, isMobile, "Bleibt.pdf");

  const dialog = await openDeleteDialog(page, "Bleibt.pdf");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  await openDeleteDialog(page, "Bleibt.pdf");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await expect(visible(page, "Bleibt.pdf")).toBeVisible();
  const { data } = await adminClient().from("sources").select("id").eq("id", id);
  expect(data).toHaveLength(1);
  expect(await fileExists(path)).toBe(true);
});

test("a confirmed deletion removes the source, its file and its text", async ({
  page,
  isMobile,
}) => {
  const { id, path } = await setUp(page, isMobile, "Weg.pdf");
  await adminClient().from("source_pages").insert({ source_id: id, page_number: 1, text: "Text." });

  const dialog = await openDeleteDialog(page, "Weg.pdf");
  await expect(dialog).toContainText("Datei, Text und Index");
  await dialog.getByRole("button", { name: "Quelle löschen" }).click();

  await expect(visible(page, "Weg.pdf")).toBeHidden();
  await expect(visible(page, "Noch keine Quellen.")).toBeVisible();
  expect(await fileExists(path)).toBe(false);
  const { count } = await adminClient()
    .from("source_pages")
    .select("*", { count: "exact", head: true })
    .eq("source_id", id);
  expect(count).toBe(0);
});

test("deleting a notebook leaves no file in the bucket", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user, "Wird gelöscht");
  const { path } = await sourceWithFile(user.id, notebookId, "Datei.pdf");
  await signIn(page, user);
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Wird gelöscht löschen" }).click();
  await page.getByRole("button", { name: "Notebook löschen", exact: true }).click();

  await expect(page.getByText("Wird gelöscht")).toHaveCount(0);
  await expect.poll(() => fileExists(path)).toBe(false);
});
