import { expect, test } from "@playwright/test";
import { makePdf } from "../src/test-support/pdf";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const MOBILE_TOUCH_TARGET_PX = 44;

test("a notebook without sources says so", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Noch keine Quellen.")).toBeVisible();
});

test("a source shows its name, status, page count and date", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, {
    name: "Mietvertrag.pdf",
    page_count: 12,
    original_date: "2023-05-06T07:08:09Z",
    original_date_origin: "xmp",
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Mietvertrag.pdf")).toBeVisible();
  const card = page
    .getByRole("listitem")
    .filter({ hasText: "Mietvertrag.pdf", visible: true })
    .first();
  await expect(card.getByText("Bereit")).toHaveCount(0);
  await expect(visible(page, "12 Seiten")).toBeVisible();
  await expect(visible(page, "06.05.2023")).toBeVisible();
});

test("the date explains where it comes from, as the metadata gives it", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, {
    name: "Neu.pdf",
    page_count: 2,
    original_date: "2023-05-06T07:08:09Z",
    original_date_origin: "xmp",
  });
  await insertSource(user, notebookId, {
    name: "Alt.pdf",
    page_count: 2,
    original_date: "2001-02-03T04:05:06Z",
    original_date_origin: "info",
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  const xmp = page.getByRole("button", { name: "06.05.2023" }).filter({ visible: true });
  // The button looks small, but its touch target reaches 44 px: a tap above and below the text
  // still hits it.
  const reach = await xmp.evaluate((button, targetPx) => {
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const margin = (targetPx - rect.height) / 2 - 1;
    const hits = (y: number) => button.contains(document.elementFromPoint(x, y));
    return hits(rect.top - margin) && hits(rect.bottom + margin);
  }, MOBILE_TOUCH_TARGET_PX);
  expect(reach).toBe(true);
  await xmp.click();
  await expect(page.getByRole("tooltip")).toContainText("laut XMP-Metadaten");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "03.02.2001" }).filter({ visible: true }).click();
  await expect(page.getByRole("tooltip")).toContainText("älteren PDF-Dateiinformationen");
});

test("a source without a date shows none", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, { name: "Ohne.pdf", page_count: 1 });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Ohne.pdf")).toBeVisible();
  await expect(page.getByRole("button", { name: /\d{2}\.\d{2}\.\d{4}/ })).toHaveCount(0);
});

test("a failed source names the reason and what to do", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, {
    name: "Geschuetzt.pdf",
    status: "failed",
    failure_reason: "encrypted",
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Fehlgeschlagen")).toBeVisible();
  await expect(visible(page, /passwortgeschützt.*erneut hoch/)).toHaveCount(0);
  await page
    .getByRole("button", { name: /Fehlergrund anzeigen/ })
    .filter({ visible: true })
    .click();
  await expect(visible(page, /passwortgeschützt.*erneut hoch/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toHaveCount(0);
});

test("a status change appears without reloading", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  const sourceId = await insertSource(user, notebookId, {
    name: "Verarbeitung.pdf",
    status: "processing",
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);
  await expect(visible(page, "In Verarbeitung")).toBeVisible();

  const { error } = await adminClient()
    .from("sources")
    .update({ status: "ready", page_count: 4 })
    .eq("id", sourceId);
  if (error) throw error;

  await expect(visible(page, "4 Seiten")).toBeVisible({ timeout: 15_000 });
  await expect(visible(page, "In Verarbeitung")).toHaveCount(0);
});

test("the sources of another user are never shown", async ({ page, isMobile }) => {
  const owner = await createTestUser();
  const stranger = await createTestUser();
  const notebookId = await createNotebook(owner);
  await insertSource(owner, notebookId, { name: "Geheim.pdf" });
  await signIn(page, stranger);

  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  if (isMobile) await expect(page.getByRole("button", { name: /#Quellen/ })).toHaveCount(0);

  await expect(page.getByText("Geheim.pdf")).toHaveCount(0);
});

test("a failed source is processed again with the retry button", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  const storagePath = `${user.id}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const { error } = await adminClient()
    .storage.from("sources")
    .upload(storagePath, makePdf(["Hallo Welt"]), { contentType: "application/pdf" });
  if (error) throw error;
  await insertSource(user, notebookId, {
    name: "Nochmal.pdf",
    status: "failed",
    failure_reason: "unknown",
    storage_path: storagePath,
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await page.getByRole("button", { name: "Erneut versuchen" }).filter({ visible: true }).click();

  await expect(visible(page, "1 Seite")).toBeVisible({ timeout: 20_000 });
  await expect(visible(page, "Fehlgeschlagen")).toHaveCount(0);
});

test("only a failed source offers a retry", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, { name: "Fertig.pdf", status: "ready", page_count: 2 });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Fertig.pdf")).toBeVisible();
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toHaveCount(0);
});

test("many sources scroll inside the sheet on mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The sheet only exists on mobile");
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  for (let index = 0; index < 14; index++) {
    await insertSource(user, notebookId, { name: `Quelle ${index}.pdf`, page_count: 2 });
  }
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  const sheet = page.locator('[data-slot="sheet-content"]');
  const height = (await sheet.boundingBox())?.height ?? 0;
  const viewport = page.viewportSize()?.height ?? 0;
  expect(height).toBeLessThanOrEqual(viewport * 0.85 + 1);

  await page.getByRole("button", { name: "Schließen" }).filter({ visible: true }).waitFor();
  await page.getByText("Quelle 13.pdf").filter({ visible: true }).scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("button", { name: /PDF hochladen/ }).filter({ visible: true }),
  ).toBeVisible();
});
