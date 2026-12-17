import { expect, test } from "@playwright/test";

const themeSwitch = (page: import("@playwright/test").Page) =>
  page.getByRole("switch", { name: "Dunkles Design" });

for (const systemTheme of ["light", "dark"] as const) {
  test(`without a manual choice the app follows the ${systemTheme} system setting`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: systemTheme });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Read right after DOMContentLoaded: the theme must already be set before any paint.
    const html = page.locator("html");
    await expect(html).toHaveClass(systemTheme === "dark" ? /dark/ : /^(?!.*dark)/);
    await expect(html).toHaveCSS("color-scheme", systemTheme);
  });
}

test("a manual choice survives a reload and beats the system setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await themeSwitch(page).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(themeSwitch(page)).toBeChecked();

  await themeSwitch(page).click();
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("without a manual choice the app follows a change of the system setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await page.emulateMedia({ colorScheme: "dark" });

  await expect(page.locator("html")).toHaveClass(/dark/);
});
