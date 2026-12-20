import { expect, test, type Page } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const OLD_TEXT = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const NEW_TEXT = "Die Kündigungsfrist beträgt sechs Monate zum Quartalsende.";

async function open(page: Page, notebookId: string, user: Parameters<typeof signIn>[1]) {
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
}

async function ask(page: Page, question: string) {
  await page.getByLabel("Frage", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
}

test("a provider that is overloaded says so and a retry brings the answer", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  await open(page, notebookId, user);

  await ask(page, `Wie lang ist die Kündigungsfrist? [Einmal-Limit] ${test.info().project.name}`);

  await expect(page.getByText(/Die KI ist gerade ausgelastet/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);

  await page.getByRole("button", { name: "Erneut versuchen", exact: true }).click();

  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText(/Die KI ist gerade ausgelastet/)).toHaveCount(0);
});

test("a provider that times out names the problem", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  await open(page, notebookId, user);

  await ask(page, "Wie lang ist die Kündigungsfrist? [Timeout]");

  await expect(page.getByText(/Die KI hat zu lange gebraucht/)).toBeVisible();
  await expect(page.getByText(/Error:|Stacktrace|\bat \w+\.\w+/)).toHaveCount(0);
});

test("a source that was still processing is searched on retry and the contradiction is checked again", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  const pending = await insertSource(user, notebookId, {
    name: "Neuer Vertrag.pdf",
    status: "processing",
  });
  await open(page, notebookId, user);

  await ask(page, "Gibt es einen Widerspruch bei der Kündigungsfrist?");

  await page.getByRole("button", { name: /Fehler 1/ }).click();
  await expect(page.getByText("Noch in Verarbeitung, nicht durchsucht")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Widersprüchliche Antworten" })).toHaveCount(0);

  const admin = adminClient();
  await admin.from("sources").update({ status: "ready", page_count: 7 }).eq("id", pending);
  const { error } = await admin.rpc("save_source_chunks", {
    p_source_id: pending,
    p_language: "german",
    p_chunks: [{ chunkIndex: 0, pageNumber: 7, text: NEW_TEXT }],
  });
  if (error) throw error;
  await page.getByRole("button", { name: "Neuer Vertrag.pdf erneut versuchen" }).click();

  await expect(page.getByRole("region", { name: "Widersprüchliche Antworten" })).toBeVisible();
  await expect(page.getByText("Noch in Verarbeitung, nicht durchsucht")).toHaveCount(0);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("region", { name: "Widersprüchliche Antworten" })).toBeVisible();
});

test("a source whose processing failed is not part of the result and offers no retry", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  await insertSource(user, notebookId, {
    name: "Kaputt.pdf",
    status: "failed",
    failure_reason: "corrupt",
  });
  await open(page, notebookId, user);

  await ask(page, "Wie lang ist die Kündigungsfrist?");

  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText("Kaputt.pdf")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /erneut versuchen/i })).toHaveCount(0);
});
