import { expect, type Page } from "@playwright/test";
import { adminClient } from "../../src/test-support/supabase";

export const NAVIGATION_NOTEBOOK_NAME = "Navigations-Notebook";

// Creates a notebook through the UI for the signed-in user and returns the path of its screen.
export async function createNotebookAndGetPath(page: Page): Promise<string> {
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "Notebook anlegen", exact: true }).click();
  await page.getByLabel("Name").fill(NAVIGATION_NOTEBOOK_NAME);
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();

  const open = page.getByRole("link", { name: `${NAVIGATION_NOTEBOOK_NAME} öffnen` }).first();
  await expect(open).toBeVisible();
  const href = await open.getAttribute("href");
  if (!href) throw new Error("The notebook card has no link");
  return href;
}

// The E2E account is shared and long-lived, so the notebooks of these tests are removed again.
export async function removeNavigationNotebooks(): Promise<void> {
  await adminClient().from("notebooks").delete().eq("name", NAVIGATION_NOTEBOOK_NAME);
}
