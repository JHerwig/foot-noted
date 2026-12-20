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

test("the marked text stays as dark as the rest of the page", async ({ page }) => {
  const viewer = await setUp(page, [`${SENTENCE} Sie ist schriftlich zu erklären.`]);
  await ask(page, QUESTION);
  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();
  const mark = viewer.locator("mark");
  await expect(mark).toHaveText(SENTENCE);

  const shot = (await mark.screenshot()).toString("base64");
  // The darkest pixel of the marked place, as brightness from 0 (black) to 255 (white).
  const darkest = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context?.drawImage(image, 0, 0);
    const pixels = context?.getImageData(0, 0, image.width, image.height).data ?? [];
    let min = 255;
    for (let index = 0; index < pixels.length; index += 4) {
      const brightness =
        0.299 * pixels[index]! + 0.587 * pixels[index + 1]! + 0.114 * pixels[index + 2]!;
      min = Math.min(min, brightness);
    }
    return min;
  }, shot);

  // A mark that lies over the text with a yellow cover would lift black to about 170.
  expect(darkest).toBeLessThan(90);
});

test("a click on an unsure source opens it at the page of its best hit", async ({ page }) => {
  const viewer = await setUp(page, [
    "Auf dieser Seite steht nur die Einleitung des Vertrags.",
    "Kündigung.",
  ]);
  await ask(page, "Wie ist die Kündigung?");

  // The only passage is too short to be cited, so the source stays unsure.
  await expect(page.getByText(/keine belegbare Antwort/)).toBeVisible();
  // The sources column has a button with the same name, so the search stays in the unsure group.
  const unsure = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /Unsichere Treffer/ }) });
  await unsure.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();

  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("2");
  await expect(viewer.getByText("Kündigung.")).toBeVisible();
  await expect(viewer.locator("mark")).toHaveCount(0);
});
