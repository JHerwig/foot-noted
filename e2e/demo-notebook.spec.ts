import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const DEMO_TIMEOUT_MS = 90_000;

test("the demo notebook comes with three documents and a history that contradicts itself", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(DEMO_TIMEOUT_MS * 2);
  await signIn(page, await createTestUser());

  await page.getByRole("button", { name: "Demo Notebook anlegen" }).click();
  await expect(page.getByRole("button", { name: /Demo wird angelegt/ })).toBeDisabled();
  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/, { timeout: DEMO_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("heading", { name: "Demo: Mietvertrag" })).toBeVisible();
  await openSources(page, isMobile);
  for (const name of ["Mietvertrag.pdf", "Mieterinformation.pdf", "Nachtrag.pdf"]) {
    await expect(visible(page, name)).toBeVisible();
  }
  await expect(page.getByText("Bereit").filter({ visible: true })).toHaveCount(3);
  if (isMobile) await page.keyboard.press("Escape");

  await expect(page.getByText("Wie lang ist die Kündigungsfrist?").first()).toBeVisible();
  await expect(page.getByText("Gilt das auch für den Vermieter?").first()).toBeVisible();
  await expect(page.getByText("Gesucht nach: Kündigungsfrist für den Vermieter")).toBeVisible();
  await expect(page.getByRole("region", { name: "Abweichende Antworten" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);
});

test("a citation of the demo history opens the document and marks the place", async ({ page }) => {
  test.setTimeout(DEMO_TIMEOUT_MS * 2);
  await signIn(page, await createTestUser());
  await page.getByRole("button", { name: "Demo Notebook anlegen" }).click();
  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/, { timeout: DEMO_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: /Nachtrag\.pdf, Seite 2/ }).click();

  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("2");
  await expect(viewer.locator("mark").first()).toBeVisible();
  await expect(viewer.locator("mark")).toContainText("abweichend davon sechs Monate");
});
