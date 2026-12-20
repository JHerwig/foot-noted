import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const RENT_TEXT =
  "Die Kündigung des Mietvertrags ist schriftlich zu erklären. Die Kündigungsfrist beträgt drei Monate.";
const HOUSE_TEXT = "Im Hof dürfen keine Fahrräder abgestellt werden.";

async function openNotebook(
  page: import("@playwright/test").Page,
  user: Awaited<ReturnType<typeof createTestUser>>,
  notebookId: string,
) {
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
}

async function ask(page: import("@playwright/test").Page, question: string) {
  await page.getByLabel("Frage", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
}

test("every source shows progress while a question runs, then its own result", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT, 4);
  await insertIndexedSource(user, notebookId, "Hausordnung.pdf", HOUSE_TEXT);
  await openNotebook(page, user, notebookId);

  await ask(page, "Wie lang ist die Kündigungsfrist?");

  const progress = page.getByRole("list", { name: "Quellen werden durchsucht" });
  await expect(progress.getByText("Mietvertrag.pdf")).toBeVisible();
  await expect(progress.getByText("Hausordnung.pdf")).toBeVisible();
  await expect(progress.getByText("wird durchsucht …")).toHaveCount(2);

  await expect(page.getByText("Gesucht nach:")).toBeVisible();
  await expect(page.getByText("Wie lang ist die Kündigungsfrist?").first()).toBeVisible();
  await expect(page.getByText("1 Stelle gefunden (Seite 4)")).toBeVisible();
  await expect(page.getByText("Keine passende Stelle")).toHaveCount(0);
});

test("a source that is still processing is named and not searched", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Fertig.pdf", RENT_TEXT);
  await insertSource(user, notebookId, { name: "Läuft.pdf", status: "processing" });
  await openNotebook(page, user, notebookId);

  await ask(page, "Kündigungsfrist");

  await page.getByRole("button", { name: /Fehler 1/ }).click();
  await expect(page.getByText("Noch in Verarbeitung, nicht durchsucht")).toBeVisible();
  await expect(page.getByText("1 Stelle gefunden (Seite 1)")).toBeVisible();
});

test("a notebook without sources cannot ask and says why", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await openNotebook(page, user, notebookId);

  await page.getByLabel("Frage", { exact: true }).fill("Gibt es hier etwas?");

  await expect(page.getByRole("button", { name: "Fragen", exact: true })).toBeDisabled();
  await expect(
    page.getByText("Lade ein PDF hoch, dann kannst du Fragen dazu stellen."),
  ).toBeVisible();
});

test("a question without words is refused with a hint", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Fertig.pdf", RENT_TEXT);
  await openNotebook(page, user, notebookId);

  await ask(page, "?!");

  await expect(page.getByText(/mindestens einem Wort/)).toBeVisible();
});
