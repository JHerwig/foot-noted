import { expect, test } from "@playwright/test";

test("opening the app serves a page of foot-noted", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle(/foot-noted/);
});
