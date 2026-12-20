import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const RENT_TEXT = "Die Kündigung des Mietvertrags ist schriftlich zu erklären.";

// The names of the sources are also listed in the sources column, so the results are looked up
// in the history only.
const chat = (page: Page) => page.getByRole("region", { name: "Verlauf" });

const section = (page: Page, title: RegExp) => chat(page).getByRole("button", { name: title });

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
  await expect(chat(page).getByText("Kaputt.pdf", { exact: true })).toHaveCount(0);
});
