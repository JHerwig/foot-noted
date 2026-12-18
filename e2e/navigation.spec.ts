import { expect, test } from "@playwright/test";
import { signIn } from "./support/sign-in";

test("all navigation targets are reachable and the active page is marked", async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ visible: true });

  await nav.getByRole("link", { name: "Profil" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Profil" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Profil" })).toHaveAttribute("aria-current", "page");

  if (isMobile) {
    await nav.getByRole("button", { name: "Mehr" }).click();
    await page.getByRole("link", { name: "User" }).click();
  } else {
    await nav.getByRole("link", { name: "User" }).click();
  }
  await expect(page).toHaveURL(/\/users$/);
  await expect(page.getByRole("heading", { name: "User" })).toBeVisible();

  await nav.getByRole("link", { name: "Notebooks" }).click();
  await expect(page).toHaveURL(/\/notebooks$/);

  await page.getByRole("link", { name: "Beispiel-Notebook öffnen" }).click();
  await expect(page).toHaveURL(/\/notebooks\/beispiel$/);
  await expect(page.getByRole("heading", { name: "Beispiel-Notebook" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Notebooks" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("the notebook screen shows the sources column on desktop and a sheet on mobile", async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  await page.goto("/notebooks/beispiel");

  if (isMobile) {
    await expect(page.getByRole("complementary", { name: "Quellen" })).toBeHidden();
    await page.getByRole("button", { name: /#Quellen/ }).click();
    await expect(page.getByRole("dialog", { name: "Quellen" })).toBeVisible();
  } else {
    await expect(page.getByRole("complementary", { name: "Quellen" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "PDF-Viewer" })).toBeVisible();
  }
});

test("the page never scrolls horizontally", async ({ page }) => {
  await signIn(page);

  for (const path of ["/notebooks", "/notebooks/beispiel", "/profile", "/users"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
