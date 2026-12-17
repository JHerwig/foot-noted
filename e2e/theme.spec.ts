import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/sign-in";

const themeSwitch = (page: Page) => page.getByRole("switch", { name: "Dunkles Design" });

for (const systemTheme of ["light", "dark"] as const) {
  test(`without a manual choice the app follows the ${systemTheme} system setting`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: systemTheme });
    await signIn(page);

    const html = page.locator("html");
    await expect(html).toHaveClass(systemTheme === "dark" ? /dark/ : /^(?!.*dark)/);
    await expect(html).toHaveCSS("color-scheme", systemTheme);
  });
}

test("a manual choice survives a reload and beats the system setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page);
  await page.goto("/profile");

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
  await signIn(page);

  await page.emulateMedia({ colorScheme: "dark" });

  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("the theme can also be switched from the sheet on mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The sheet only exists on small screens");
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page);

  await page.getByRole("button", { name: "Mehr" }).click();
  await page.getByRole("dialog").getByRole("switch", { name: "Dunkles Design" }).click();

  await expect(page.locator("html")).toHaveClass(/dark/);
});
