import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, openSources, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

test("adding a URL as a source is announced as a preview and does nothing", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  const button = page.getByRole("button", { name: "+ URL hinzufügen" }).filter({ visible: true });
  await expect(button).toHaveAttribute("aria-disabled", "true");

  // Tooltips open on keyboard focus, and on a tap on a phone.
  await expect(async () => {
    if (isMobile) await button.tap({ force: true });
    else await button.focus();
    await expect(page.getByRole("tooltip")).toContainText("Vorschau", { timeout: 2000 });
  }).toPass();
});
