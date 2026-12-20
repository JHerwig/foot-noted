import { expect, test, type Locator, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const SOURCES_COLUMN_MIN_PX = 260;
const SOURCES_COLUMN_MAX_PX = 296;

async function openNotebookWith(
  page: Page,
  isMobile: boolean,
  sources: Parameters<typeof insertSource>[2][],
) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  for (const fields of sources) await insertSource(user, notebookId, fields);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  if (!result) throw new Error("Element has no box");
  return result;
}

test("the sources column grows with the viewport between its minimum and maximum", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebookWith(page, isMobile, [{ name: "Mietvertrag.pdf" }]);

  const columnWidth = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    return (await box(page.getByRole("complementary", { name: "Quellen" }))).width;
  };
  expect(await columnWidth(900)).toBe(SOURCES_COLUMN_MIN_PX);
  const between = await columnWidth(1100);
  expect(between).toBeGreaterThan(SOURCES_COLUMN_MIN_PX);
  expect(between).toBeLessThan(SOURCES_COLUMN_MAX_PX);
  expect(await columnWidth(1600)).toBe(SOURCES_COLUMN_MAX_PX);
});

test("at its maximum width the column keeps badge, retry button and size of a failed source in one line", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebookWith(page, isMobile, [
    { name: "Mietvertrag.pdf", status: "failed", failure_reason: "timeout", size_bytes: 1_700_000 },
  ]);
  await page.setViewportSize({ width: 1600, height: 900 });

  const badge = await box(
    page
      .getByRole("button", { name: /Fehlgeschlagen/ })
      .filter({ visible: true })
      .first(),
  );
  const size = await box(visible(page, "1,7 MB"));
  expect(size.y + size.height / 2).toBeGreaterThan(badge.y);
  expect(size.y + size.height / 2).toBeLessThan(badge.y + badge.height);
});
