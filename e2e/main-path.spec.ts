import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "../src/test-support/pdf";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { waitUntilIndexed } from "./support/indexed-pdf";
import { openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const NOTEBOOK_NAME = "Mein Mietvertrag";
const SENTENCE = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const PROCESSING_TIMEOUT_MS = 60_000;
const PAGE_WIDTH = 1200;

const contract = {
  name: "Mietvertrag.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(
    makePdf(
      ["Einleitung zum Vertrag ohne Frist.", `${SENTENCE} Sie ist schriftlich zu erklären.`],
      {
        pageWidth: PAGE_WIDTH,
      },
    ),
  ),
};

async function expectJumpToSource(page: Page) {
  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();

  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("2");
  await expect(viewer.locator("mark")).toHaveText(SENTENCE);
}

test("login, notebook, upload, question, citation and the jump to the source, still there after a reload", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(PROCESSING_TIMEOUT_MS * 3);
  const user = await createTestUser();
  await signIn(page, user);

  await page.getByRole("button", { name: "Notebook anlegen", exact: true }).click();
  await page.getByLabel("Name").fill(NOTEBOOK_NAME);
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  await page.getByRole("link", { name: `${NOTEBOOK_NAME} öffnen` }).click();
  await expect(page.getByRole("heading", { name: NOTEBOOK_NAME })).toBeVisible();

  await openSources(page, isMobile);
  await page.locator("input[type=file]").last().setInputFiles(contract);
  await expect(visible(page, "Mietvertrag.pdf")).toBeVisible();
  await expect(visible(page, "Bereit")).toBeVisible({ timeout: PROCESSING_TIMEOUT_MS });
  await waitUntilIndexed(user);
  if (isMobile) await page.keyboard.press("Escape");

  await page.getByLabel("Frage", { exact: true }).fill("Wie lang ist die Kündigungsfrist?");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expectJumpToSource(page);

  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("heading", { name: NOTEBOOK_NAME })).toBeVisible();
  await expect(page.getByText("Wie lang ist die Kündigungsfrist?").first()).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await openSources(page, isMobile);
  await expect(visible(page, "Mietvertrag.pdf")).toBeVisible();
  if (isMobile) await page.keyboard.press("Escape");
  await expectJumpToSource(page);

  await page.goto("/notebooks");
  await expect(page.getByRole("link", { name: `${NOTEBOOK_NAME} öffnen` })).toBeVisible();
});
