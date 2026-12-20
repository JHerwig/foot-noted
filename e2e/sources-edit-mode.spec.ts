import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

type SourceFixture = { name: string; status?: string; failure_reason?: string };

async function openNotebook(page: Page, sources: SourceFixture[]) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  for (const source of sources) await insertSource(user, notebookId, source);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  return notebookId;
}

const column = (page: Page) => page.getByRole("complementary", { name: "Quellen" });
const editButton = (page: Page) => page.getByRole("button", { name: "Quellen bearbeiten" });
const doneButton = (page: Page) => page.getByRole("button", { name: "Bearbeiten beenden" });

test("the mobile button shows the count as a badge next to the name", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "The button exists on mobile only");
  await openNotebook(page, [{ name: "A.pdf" }, { name: "B.pdf" }]);

  const button = page.getByRole("button", { name: /#Quellen/ });
  await expect(button).toHaveAccessibleName("#Quellen 2");
  await expect(button).not.toContainText("(");
});

test("the mobile button counts zero sources", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The button exists on mobile only");
  await openNotebook(page, []);

  await expect(page.getByRole("button", { name: /#Quellen/ })).toHaveAccessibleName("#Quellen 0");
});

test("the mobile sheet is in edit mode and has no switch", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The sheet exists on mobile only");
  await openNotebook(page, [{ name: "A.pdf" }]);
  await page.getByRole("button", { name: /#Quellen/ }).click();

  const dialog = page.getByRole("dialog", { name: "Quellen" });
  await expect(dialog.getByRole("button", { name: /PDF hochladen/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "A.pdf löschen" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Quellen bearbeiten" })).toHaveCount(0);
});

test("the column header shows the count and starts in view mode with sources", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [{ name: "A.pdf" }, { name: "B.pdf" }]);

  await expect(column(page).getByRole("heading", { name: "Quellen" })).toBeVisible();
  await expect(column(page).getByText("2", { exact: true })).toBeVisible();
  await expect(editButton(page)).toBeVisible();
  await expect(column(page).getByRole("button", { name: /PDF hochladen/ })).toHaveCount(0);
  await expect(column(page).getByRole("button", { name: /URL hinzufügen/ })).toHaveCount(0);
  await expect(column(page).getByRole("button", { name: /löschen/ })).toHaveCount(0);
});

test("a notebook without sources starts in edit mode", async ({ page, isMobile }) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, []);

  await expect(doneButton(page)).toBeVisible();
  await expect(column(page).getByRole("button", { name: /PDF hochladen/ })).toBeVisible();
  await expect(column(page).getByText("Noch keine Quellen.")).toBeVisible();
});

test("the switch is keyboard operable and toggles between the modes without reloading", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [{ name: "A.pdf" }]);

  await editButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(doneButton(page)).toBeVisible();
  await expect(column(page).getByRole("button", { name: "A.pdf löschen" })).toBeVisible();
  await expect(column(page).getByRole("button", { name: /PDF hochladen/ })).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(editButton(page)).toBeVisible();
  await expect(column(page).getByRole("button", { name: "A.pdf löschen" })).toHaveCount(0);
});

test("edit mode groups the sources into ready and failed", async ({ page, isMobile }) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [
    { name: "Gut.pdf" },
    { name: "Laeuft.pdf", status: "processing" },
    { name: "Kaputt.pdf", status: "failed", failure_reason: "corrupt" },
  ]);
  await editButton(page).click();

  const ready = column(page).getByRole("region", { name: "Bereit" });
  const failed = column(page).getByRole("region", { name: "Fehlerhaft" });
  await expect(ready.getByText("Gut.pdf")).toBeVisible();
  await expect(ready.getByText("Laeuft.pdf")).toBeVisible();
  await expect(failed.getByText("Kaputt.pdf")).toBeVisible();
  await expect(ready.getByText("Kaputt.pdf")).toHaveCount(0);
});

test("a group without sources is not shown", async ({ page, isMobile }) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [{ name: "Gut.pdf" }]);
  await editButton(page).click();

  await expect(column(page).getByRole("region", { name: "Bereit" })).toBeVisible();
  await expect(column(page).getByRole("region", { name: "Fehlerhaft" })).toHaveCount(0);
});

test("view mode lists the sources in one list and hides failed ones", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [
    { name: "Gut.pdf" },
    { name: "Kaputt.pdf", status: "failed", failure_reason: "corrupt" },
  ]);

  await expect(column(page).getByText("Gut.pdf")).toBeVisible();
  await expect(column(page).getByText("Kaputt.pdf")).toHaveCount(0);
  await expect(column(page).getByRole("button", { name: "Erneut versuchen" })).toHaveCount(0);
  await expect(column(page).getByRole("heading", { name: "Bereit" })).toHaveCount(0);
});

test("view mode with only failed sources shows an empty state", async ({ page, isMobile }) => {
  test.skip(isMobile, "The column exists on desktop only");
  await openNotebook(page, [{ name: "Kaputt.pdf", status: "failed", failure_reason: "corrupt" }]);

  await expect(column(page).getByText("Keine fehlerfreien Quellen.")).toBeVisible();
  await expect(column(page).getByText("Kaputt.pdf")).toHaveCount(0);
});

test("many sources scroll inside the column and never the whole page", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The column exists on desktop only");
  const many = Array.from({ length: 25 }, (_, index) => ({ name: `Quelle ${index}.pdf` }));
  await openNotebook(page, many);
  await editButton(page).click();

  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    const main = document.querySelector("main");
    const aside = document.querySelector("aside[aria-label=Quellen]");
    return {
      page: Math.max(
        root.scrollHeight - root.clientHeight,
        (main?.scrollHeight ?? 0) - (main?.clientHeight ?? 0),
      ),
      column: (aside?.scrollHeight ?? 0) - (aside?.clientHeight ?? 0),
    };
  });
  expect(overflow.page).toBeLessThanOrEqual(0);
  expect(overflow.column).toBeGreaterThan(0);
});
