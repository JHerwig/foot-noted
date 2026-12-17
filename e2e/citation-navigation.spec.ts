import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedPdfSource } from "./support/indexed-pdf";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const SENTENCE = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const QUESTION = "Wie lang ist die Kündigungsfrist?";

async function ask(page: Page, question: string) {
  await page.getByLabel("Frage", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
}

async function setUp(page: Page, pages: string[]) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedPdfSource(user, notebookId, "Mietvertrag.pdf", pages);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  return page.getByRole("complementary", { name: "PDF-Viewer" });
}

test("a click on a citation opens the page and marks the quoted place", async ({ page }) => {
  const viewer = await setUp(page, [
    "Auf dieser Seite steht nur die Einleitung des Vertrags.",
    `${SENTENCE} Sie ist schriftlich zu erklären.`,
  ]);
  await ask(page, QUESTION);

  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();

  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("2");
  await expect(viewer.locator("mark")).toHaveText(SENTENCE);
  await expect(viewer.getByText("konnte nicht markiert werden")).toHaveCount(0);

  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();
  await expect(viewer.locator("mark")).toHaveText(SENTENCE);
});

test("the mark belongs to the cited page only", async ({ page }) => {
  const viewer = await setUp(page, ["Einleitung ohne Bedeutung.", `${SENTENCE} Weiterer Text.`]);
  await ask(page, QUESTION);
  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();
  await expect(viewer.locator("mark")).toHaveCount(1);

  await viewer.getByRole("button", { name: "Vorherige Seite" }).click();

  await expect(viewer.getByText("Einleitung ohne Bedeutung.")).toBeVisible();
  await expect(viewer.locator("mark")).toHaveCount(0);
});

test("a quote that appears twice on the page opens it without marking anything", async ({
  page,
}) => {
  const viewer = await setUp(page, [`${SENTENCE} ${SENTENCE}`]);
  await ask(page, QUESTION);

  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();

  await expect(viewer.getByText("Die Stelle konnte nicht markiert werden")).toBeVisible();
  await expect(viewer.locator("mark")).toHaveCount(0);
});
