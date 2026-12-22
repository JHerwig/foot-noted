import { expect, test, type Page } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const RENT_TEXT =
  "Die Kündigungsfrist beträgt drei Monate zum Monatsende. Sie ist schriftlich zu erklären.";

async function setUp(page: Page) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  const sourceId = await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT, 3);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  return { user, notebookId, sourceId };
}

async function ask(page: Page, question: string) {
  await page.getByLabel("Frage", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
}

test("questions and answers are still there after a reload", async ({ page }) => {
  await setUp(page);
  await ask(page, "Wie lang ist die Kündigungsfrist?");
  await expect(page.getByRole("list", { name: "Belege" })).toBeVisible();

  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("Wie lang ist die Kündigungsfrist?").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Belege" })).toBeVisible();
  await expect(page.getByText("Mietvertrag.pdf, Seite 3", { exact: true })).toBeVisible();
});

test("a follow-up keeps the earlier exchange above it", async ({ page }) => {
  await setUp(page);
  await ask(page, "Wie lang ist die Kündigungsfrist?");
  await expect(page.getByRole("article")).toHaveCount(1);

  await ask(page, "Und die Kündigungsfrist schriftlich?");

  await expect(page.getByRole("article")).toHaveCount(2);
  const exchanges = page.getByRole("listitem").filter({ has: page.getByRole("article") });
  await expect(exchanges.first()).toContainText("Wie lang ist die Kündigungsfrist?");
  await expect(exchanges.last()).toContainText("Und die Kündigungsfrist schriftlich?");
});

test("clearing the history asks first and removes only after confirmation", async ({ page }) => {
  await setUp(page);
  await ask(page, "Wie lang ist die Kündigungsfrist?");
  await expect(page.getByRole("article")).toHaveCount(1);

  await page.getByRole("button", { name: "Verlauf löschen" }).click();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Verlauf löschen" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("article")).toHaveCount(1);

  await page.getByRole("button", { name: "Verlauf löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Verlauf löschen" }).click();

  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByText("Stelle eine Frage zu deinen Quellen.")).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("a citation of a deleted source stays, struck through", async ({ page }) => {
  const { sourceId } = await setUp(page);
  await ask(page, "Wie lang ist die Kündigungsfrist?");
  await expect(page.getByRole("list", { name: "Belege" })).toBeVisible();

  const { error } = await adminClient().from("sources").delete().eq("id", sourceId);
  if (error) throw error;
  await page.reload();
  await page.waitForLoadState("networkidle");

  const name = page.locator("span.line-through").filter({ hasText: /Mietvertrag\.pdf, Seite 3/ });
  await expect(name).toBeVisible();
  await expect(name).toContainText("Quelle gelöscht");
});

test("the history of another user is never shown", async ({ page }) => {
  const { notebookId } = await setUp(page);
  await ask(page, "Wie lang ist die Kündigungsfrist?");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.context().clearCookies();

  const stranger = await createTestUser();
  await signIn(page, stranger);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("Wie lang ist die Kündigungsfrist?")).toHaveCount(0);
});
