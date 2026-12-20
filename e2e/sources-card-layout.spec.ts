import { expect, test, type Locator, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const TOUCH_TARGET_PX = 44;
const SOURCES_COLUMN_MIN_PX = 260;
const SOURCES_COLUMN_MAX_PX = 296;
const LONG_UNBROKEN_NAME = "Nebenkostenabrechnung2025Abschlussbericht.pdf";
// Long enough for more than two lines on the wide mobile card as well, within the 120 characters a name may have.
const NAME_FOR_THREE_LINES =
  "Vereinbarung über die Nutzung der Gemeinschaftseinrichtungen und der Dachterrasse im Mehrfamilienhaus 2025 final.pdf";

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

const visibleCard = (page: Page) => page.getByRole("listitem").filter({ visible: true }).first();
const deleteButton = (page: Page) =>
  page
    .getByRole("button", { name: /löschen$/ })
    .filter({ visible: true })
    .first();

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  if (!result) throw new Error("Element has no box");
  return result;
}

test("a long file name wraps and the delete button stays in the top right corner of the card", async ({
  page,
  isMobile,
}) => {
  await openNotebookWith(page, isMobile, [{ name: LONG_UNBROKEN_NAME }]);

  const card = await box(visibleCard(page));
  const button = await box(deleteButton(page));
  expect(button.x).toBeGreaterThanOrEqual(card.x);
  expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width);
  expect(button.y - card.y).toBeLessThan(button.width);
  expect(card.x + card.width - (button.x + button.width)).toBeLessThan(button.width);
});

test("the delete button is small but its touch target is at least 44 px", async ({
  page,
  isMobile,
}) => {
  await openNotebookWith(page, isMobile, [{ name: LONG_UNBROKEN_NAME }]);

  const button = await box(deleteButton(page));
  expect(button.width).toBeLessThan(TOUCH_TARGET_PX);
  const reach = (TOUCH_TARGET_PX - button.width) / 2 - 0.5;
  const sides: [number, number][] = [
    [-reach, button.height / 2],
    [button.width + reach, button.height / 2],
    [button.width / 2, -reach],
    [button.width / 2, button.height + reach],
  ];
  for (const [dx, dy] of sides) {
    const label = await page.evaluate(
      ([x, y]: [number, number]) =>
        document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label") ?? null,
      [button.x + dx, button.y + dy] as [number, number],
    );
    expect(label).toBe(`${LONG_UNBROKEN_NAME} löschen`);
  }
});

test("a name that would need a third line is set smaller", async ({ page, isMobile }) => {
  await openNotebookWith(page, isMobile, [{ name: "Kurz.pdf" }, { name: NAME_FOR_THREE_LINES }]);

  const fontSize = (text: string) =>
    visible(page, text).evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    );
  expect(await fontSize(NAME_FOR_THREE_LINES)).toBeLessThan(await fontSize("Kurz.pdf"));
});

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

test("the retry button has a touch target of at least 44 px without reaching into the badge", async ({
  page,
  isMobile,
}) => {
  await openNotebookWith(page, isMobile, [
    { name: "Mietvertrag.pdf", status: "failed", failure_reason: "timeout" },
  ]);

  const retry = page.getByRole("button", { name: "Erneut versuchen" }).filter({ visible: true });
  const badge = page.getByRole("button", { name: /Fehlgeschlagen/ }).filter({ visible: true });
  const retryBox = await box(retry.first());
  const badgeBox = await box(badge.first());
  const reach = (TOUCH_TARGET_PX - retryBox.width) / 2 - 0.5;
  const labelAt = (x: number, y: number) =>
    page.evaluate(
      ([px, py]: [number, number]) =>
        document.elementFromPoint(px, py)?.closest("button")?.getAttribute("aria-label") ?? null,
      [x, y] as [number, number],
    );

  const sides: [number, number][] = [
    [retryBox.x - reach, retryBox.y + retryBox.height / 2],
    [retryBox.x + retryBox.width + reach, retryBox.y + retryBox.height / 2],
    [retryBox.x + retryBox.width / 2, retryBox.y - reach],
    [retryBox.x + retryBox.width / 2, retryBox.y + retryBox.height + reach],
  ];
  for (const [x, y] of sides) expect(await labelAt(x, y)).toBe("Erneut versuchen");

  // The last pixel of the badge is still the badge, not the enlarged area of the retry button.
  const badgeEdge = await labelAt(
    badgeBox.x + badgeBox.width - 1,
    badgeBox.y + badgeBox.height / 2,
  );
  expect(badgeEdge).toMatch(/^Fehlgeschlagen/);
});

test("the retry button does not take taps from the delete button of the same card", async ({
  page,
  isMobile,
}) => {
  await openNotebookWith(page, isMobile, [
    { name: "Mietvertrag.pdf", status: "failed", failure_reason: "timeout" },
  ]);

  const remove = await box(deleteButton(page));
  const label = await page.evaluate(
    ([x, y]: [number, number]) =>
      document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label") ?? null,
    [remove.x + remove.width / 2, remove.y + remove.height + 5.5] as [number, number],
  );
  expect(label).toBe("Mietvertrag.pdf löschen");
});
