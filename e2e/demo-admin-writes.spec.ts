import { expect, test } from "@playwright/test";
import { makePdf } from "../src/test-support/pdf";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertPdfSource } from "./support/pdf-files";
import { signInWithoutForm } from "./support/session";
import { enterEditMode, visible } from "./support/sources";

// The shared demo is one notebook for the whole database, so this spec runs alone in its singleton
// project (see playwright.config.ts).
async function removeDemos() {
  const { error } = await adminClient().from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
}

test.beforeEach(removeDemos);
test.afterEach(removeDemos);
test.afterAll(deleteCreatedUsers);

async function seedSharedDemo(ownerId: string): Promise<string> {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Demo", owner_id: ownerId, demo_kind: "shared" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function usedBytes(userId: string): Promise<number> {
  const { data, error } = await adminClient().rpc("storage_used_bytes", { p_owner_id: userId });
  if (error) throw error;
  return Number(data);
}

test("a second admin uploads a PDF into the shared demo and deletes it again, for the owner", async ({
  page,
}) => {
  const owner = await createTestUser({ role: "admin" });
  const other = await createTestUser({ role: "admin" });
  const notebookId = await seedSharedDemo(owner.id);
  await signInWithoutForm(page, other);
  await page.getByRole("link", { name: "Demo öffnen" }).click();
  await expect(page).toHaveURL(new RegExp(`/notebooks/${notebookId}$`));
  await page.waitForLoadState("networkidle");
  await enterEditMode(page);

  const pdf = makePdf(["Die Kündigungsfrist beträgt drei Monate."]);
  await page
    .locator("input[type=file]")
    .last()
    .setInputFiles({
      name: "Vertrag.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf),
    });

  await expect(visible(page, "Vertrag.pdf")).toBeVisible();
  await expect.poll(() => usedBytes(owner.id)).toBe(pdf.length);
  expect(await usedBytes(other.id)).toBe(0);

  await page.getByRole("button", { name: "Vertrag.pdf löschen" }).filter({ visible: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Quelle löschen" }).click();
  await expect(visible(page, "Vertrag.pdf")).toBeHidden();
  await expect.poll(() => usedBytes(owner.id)).toBe(0);
});

test("a question of a second admin stays in the history of the shared demo, and the owner sees it", async ({
  page,
  browser,
}) => {
  const owner = await createTestUser({ role: "admin" });
  const other = await createTestUser({ role: "admin" });
  const notebookId = await seedSharedDemo(owner.id);
  await insertPdfSource(owner, notebookId, "Vertrag.pdf", ["Kein Treffer hier."]);
  await signInWithoutForm(page, other);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Frage", { exact: true }).fill("Wie lang ist die Frist?");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();

  await expect(page.getByText("Wie lang ist die Frist?").first()).toBeVisible();
  await expect
    .poll(async () => {
      const { data } = await adminClient()
        .from("chat_exchanges")
        .select("id")
        .eq("notebook_id", notebookId);
      return data?.length;
    })
    .toBe(1);
  const context = await browser.newContext();
  const ownerPage = await context.newPage();
  await signInWithoutForm(ownerPage, owner);
  await ownerPage.goto(`/notebooks/${notebookId}`);
  await expect(ownerPage.getByText("Wie lang ist die Frist?").first()).toBeVisible();
  await context.close();
});

test("an ordinary user finds nothing of the shared demo, and an admin nothing of the notebook of another", async ({
  page,
  browser,
}) => {
  const owner = await createTestUser({ role: "admin" });
  const user = await createTestUser();
  const other = await createTestUser({ role: "admin" });
  const demoId = await seedSharedDemo(owner.id);
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Privat", owner_id: owner.id })
    .select("id")
    .single();
  if (error) throw error;
  await signInWithoutForm(page, user);

  await page.goto(`/notebooks/${demoId}`);
  await expect(page.getByRole("heading", { name: "Nicht gefunden" })).toBeVisible();

  const context = await browser.newContext();
  const otherPage = await context.newPage();
  await signInWithoutForm(otherPage, other);
  await otherPage.goto(`/notebooks/${data.id}`);
  await expect(otherPage.getByRole("heading", { name: "Nicht gefunden" })).toBeVisible();
  await context.close();
});
