import { expect, test } from "@playwright/test";
import { signIn } from "./support/sign-in";

test("the about page without a session leads to the login", async ({ page }) => {
  await page.goto("/about");

  await expect(page).toHaveURL(/\/login$/);
});

test("the about page is reachable from the navigation and shows version and libraries", async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ visible: true });

  if (isMobile) await nav.getByRole("button", { name: "Mehr" }).click();
  await page.getByRole("link", { name: "Über foot-noted" }).filter({ visible: true }).click();

  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: "Über foot-noted" })).toBeVisible();
  await expect(page.getByText(/^[0-9a-f]{7}$/)).toBeVisible();
  await expect(page.getByText("next", { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+\.\d+\.\d+.* · \S+/).first()).toBeVisible();
});
