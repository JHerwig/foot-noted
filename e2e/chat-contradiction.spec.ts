import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const OLD_TEXT = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const NEW_TEXT = "Die Kündigungsfrist beträgt sechs Monate zum Quartalsende.";

test("contradicting sources show a warning and the deviating answer with its own citations", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  await insertIndexedSource(user, notebookId, "Neuer Vertrag.pdf", NEW_TEXT, 7);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page
    .getByLabel("Frage", { exact: true })
    .fill("Gibt es einen Widerspruch bei der Kündigungsfrist?");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();

  const first = page.getByRole("article").first();
  await expect(first.getByText("Alter Vertrag.pdf, Seite 2", { exact: true })).toBeVisible();

  const deviating = page.getByRole("region", { name: "Widersprüchliche Antworten" });
  await expect(deviating.getByRole("status")).toContainText("Die Quellen widersprechen sich");
  await expect(deviating.getByRole("status")).toContainText(
    "Keine Antwort ist als richtig markiert",
  );
  await expect(deviating.getByText("Neuer Vertrag.pdf, Seite 7", { exact: true })).toBeVisible();
  await expect(deviating.getByText(NEW_TEXT).first()).toBeVisible();
  await expect(page.getByText(/ist richtig|korrekte Antwort|Mehrheit/i)).toHaveCount(0);
});

test("one answer shows no warning", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Alter Vertrag.pdf", OLD_TEXT, 2);
  await insertIndexedSource(user, notebookId, "Neuer Vertrag.pdf", NEW_TEXT, 7);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Frage", { exact: true }).fill("Wie lang ist die Kündigungsfrist?");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();

  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Widersprüchliche Antworten" })).toHaveCount(0);
});
