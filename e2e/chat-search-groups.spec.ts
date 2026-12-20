import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const RENT_TEXT = "Die Kündigung des Mietvertrags ist schriftlich zu erklären.";
const HOUSE_TEXT = "Im Hof dürfen keine Fahrräder abgestellt werden.";
const MIN_TOUCH_TARGET = 44;

async function askInNotebook(
  page: Page,
  user: Awaited<ReturnType<typeof createTestUser>>,
  notebookId: string,
  question: string,
) {
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Frage", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
  await expect(chat(page).getByText("Gesucht nach:")).toBeVisible();
}

// The names of the sources are also listed in the sources column, so the results are looked up
// in the history only.
const chat = (page: Page) => page.getByRole("region", { name: "Verlauf" });

const section = (page: Page, title: RegExp) => chat(page).getByRole("button", { name: title });

test("hits are open, errors are closed and sources without a passage are left out", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT, 4);
  await insertIndexedSource(user, notebookId, "Hausordnung.pdf", HOUSE_TEXT);
  await insertSource(user, notebookId, { name: "Läuft.pdf", status: "processing" });
  await insertSource(user, notebookId, { name: "Kaputt.pdf", status: "failed" });

  await askInNotebook(page, user, notebookId, "Kündigung");

  const hits = section(page, /Erfolgreiche Treffer 1/);
  await expect(hits).toHaveAttribute("aria-expanded", "true");
  await expect(chat(page).getByText("Mietvertrag.pdf")).toBeVisible();
  await expect(chat(page).getByText("1 Stelle gefunden (Seite 4)")).toBeVisible();

  const errors = section(page, /Fehler 1/);
  await expect(errors).toHaveAttribute("aria-expanded", "false");
  await expect(chat(page).getByText("Läuft.pdf")).toBeHidden();

  await expect(chat(page).getByText("Hausordnung.pdf")).toHaveCount(0);
  await expect(chat(page).getByText("Keine passende Stelle")).toHaveCount(0);
  await expect(section(page, /Widersprüche/)).toHaveCount(0);
});

test("the errors open on click and name what happened to each source", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT);
  await insertSource(user, notebookId, { name: "Läuft.pdf", status: "processing" });
  await insertSource(user, notebookId, { name: "Lädt.pdf", status: "uploading" });

  await askInNotebook(page, user, notebookId, "Kündigung");
  await section(page, /Fehler 2/).click();

  await expect(section(page, /Fehler 2/)).toHaveAttribute("aria-expanded", "true");
  await expect(chat(page).getByText("Läuft.pdf")).toBeVisible();
  await expect(chat(page).getByText("Lädt.pdf")).toBeVisible();
  await expect(chat(page).getByText("Noch in Verarbeitung, nicht durchsucht")).toHaveCount(2);
});

test("a failed source takes no part in the search", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT);
  await insertSource(user, notebookId, { name: "Kaputt.pdf", status: "failed" });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Frage", { exact: true }).fill("Kündigung");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();
  const progress = chat(page).getByRole("list", { name: "Quellen werden durchsucht" });
  await expect(progress.getByText("Mietvertrag.pdf")).toBeVisible();
  await expect(progress.getByText("Kaputt.pdf")).toHaveCount(0);

  await expect(chat(page).getByText("Gesucht nach:")).toBeVisible();
  await expect(section(page, /Fehler/)).toHaveCount(0);
  await expect(chat(page).getByText("Kaputt.pdf")).toHaveCount(0);
});

test("a notebook with only failed sources cannot ask", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, { name: "Kaputt.pdf", status: "failed" });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Frage", { exact: true }).fill("Gibt es hier etwas?");

  await expect(page.getByRole("button", { name: "Fragen", exact: true })).toBeDisabled();
  await expect(
    chat(page).getByText("Lade ein PDF hoch, dann kannst du Fragen dazu stellen."),
  ).toBeVisible();
});

test("a section can be operated with the keyboard", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT);

  await askInNotebook(page, user, notebookId, "Kündigung");
  const hits = section(page, /Erfolgreiche Treffer/);
  await hits.focus();
  await page.keyboard.press("Enter");

  await expect(hits).toHaveAttribute("aria-expanded", "false");
  await expect(chat(page).getByText("Mietvertrag.pdf")).toBeHidden();

  await page.keyboard.press("Space");

  await expect(hits).toHaveAttribute("aria-expanded", "true");
  await expect(chat(page).getByText("Mietvertrag.pdf")).toBeVisible();
});

test("the heading of a section is a touch target of at least 44 px", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Mietvertrag.pdf", RENT_TEXT);

  await askInNotebook(page, user, notebookId, "Kündigung");

  const box = await section(page, /Erfolgreiche Treffer/).boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
});

test("without a hit and without an error a hint replaces the sections", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(user, notebookId, "Hausordnung.pdf", HOUSE_TEXT);

  await askInNotebook(page, user, notebookId, "Kündigung");

  await expect(
    chat(page).getByText("In keiner Quelle wurde eine passende Stelle gefunden."),
  ).toBeVisible();
  await expect(section(page, /Erfolgreiche Treffer/)).toHaveCount(0);
  await expect(section(page, /Fehler/)).toHaveCount(0);
  await expect(chat(page).getByText("Hausordnung.pdf")).toHaveCount(0);
});
