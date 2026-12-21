import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "The sources column is collapsible on desktop only");
});

const SOURCE_NAME = "Collapse.pdf";

test("the sources column collapses, expands and keeps its state after a reload", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, { name: SOURCE_NAME });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);

  const column = page.getByRole("complementary", { name: "Quellen" });
  await expect(column.getByText(SOURCE_NAME)).toBeVisible();

  await column.getByRole("button", { name: "Quellen einklappen" }).click();
  await expect(column.getByRole("button", { name: "Quellen ausklappen" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(column.getByText(SOURCE_NAME)).toBeHidden();

  await page.reload();
  await expect(column.getByRole("button", { name: "Quellen ausklappen" })).toBeVisible();
  await expect(column.getByText(SOURCE_NAME)).toBeHidden();

  await column.getByRole("button", { name: "Quellen ausklappen" }).click();
  await expect(column.getByText(SOURCE_NAME)).toBeVisible();
});

test("the collapsed state applies to another notebook", async ({ page }) => {
  const user = await createTestUser();
  const first = await createNotebook(user);
  const second = await createNotebook(user);
  await signIn(page, user);
  await page.goto(`/notebooks/${first}`);
  await page.getByRole("button", { name: "Quellen einklappen" }).click();

  await page.goto(`/notebooks/${second}`);

  await expect(page.getByRole("button", { name: "Quellen ausklappen" })).toBeVisible();
});
