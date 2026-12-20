import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const REASONS: [string, RegExp][] = [
  ["corrupt", /beschädigt oder kein gültiges PDF/],
  ["encrypted", /passwortgeschützt/],
  ["too-many-pages", /zu viele Seiten/],
  ["timeout", /zu lange gedauert/],
  ["memory", /zu aufwendig/],
  ["scanned-no-ocr", /nur Bilder und keinen Text/],
];

for (const [reason, message] of REASONS) {
  test(`a source that failed as ${reason} explains it and what to do`, async ({
    page,
    isMobile,
  }) => {
    const user = await createTestUser();
    const notebookId = await createNotebook(user);
    await insertSource(user, notebookId, {
      name: `${reason}.pdf`,
      status: "failed",
      failure_reason: reason,
    });
    await signIn(page, user);
    await page.goto(`/notebooks/${notebookId}`);
    await openSources(page, isMobile);

    // The reason sits in the tooltip of the badge and opens on a click or a tap.
    const badge = page.getByRole("button", { name: /Fehlgeschlagen/ }).filter({ visible: true });
    await badge.first().click();
    await expect(visible(page, message)).toBeVisible();
  });
}

test("a mixed PDF is called incomplete and names the pages without text", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, {
    name: "Gemischt.pdf",
    page_count: 6,
    unreadable_pages: [2, 5],
  });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Fehlgeschlagen")).toHaveCount(0);
  // The pages sit in the tooltip of the badge and open on a click or a tap.
  const badge = page.getByRole("button", { name: /Unvollständig/ }).filter({ visible: true });
  await badge.first().click();
  await expect(visible(page, /Seiten 2 und 5 enthalten keinen lesbaren Text/)).toBeVisible();
});

test("a source with text on every page shows no badge", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertSource(user, notebookId, { name: "Vollständig.pdf", page_count: 3 });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);

  await expect(visible(page, "Vollständig.pdf")).toBeVisible();
  await expect(visible(page, "Unvollständig")).toHaveCount(0);
  await expect(visible(page, "Fehlgeschlagen")).toHaveCount(0);
});
