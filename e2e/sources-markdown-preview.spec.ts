import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

async function openEmptyNotebook(page: Page, isMobile: boolean) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  if (!isMobile) return page.getByRole("complementary", { name: "Quellen" });
  await page.getByRole("button", { name: /#Quellen/ }).click();
  return page.getByRole("dialog", { name: "Quellen" });
}

test("the Markdown placeholder is disabled, keyboard reachable and shows the preview hint", async ({
  page,
  isMobile,
}) => {
  const container = await openEmptyNotebook(page, isMobile);
  const button = container.getByRole("button", { name: "+ Markdown hinzufügen" });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await expect(button).toHaveAttribute("aria-disabled", "true");
  if (!isMobile) {
    await button.focus();
    await expect(page.getByRole("tooltip")).toContainText(
      "Vorschau: Markdown-Dateien als Quelle sind noch nicht verfügbar.",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();
  }

  await button.click({ force: true });
  await expect(page.getByRole("tooltip")).toContainText("Vorschau");
  expect(requests).toEqual([]);
});
