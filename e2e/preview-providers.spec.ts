import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

test("managing several AI providers is announced as a preview and does nothing", async ({
  page,
  isMobile,
}) => {
  await signIn(page, await createTestUser());
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("KI-Provider (Vorschau)")).toBeVisible();
  await expect(page.getByText("Pro Provider ein Token-Kontingent einstellen")).toBeVisible();
  const button = page.getByRole("button", { name: "+ KI-Provider hinzufügen" });
  await expect(button).toHaveAttribute("aria-disabled", "true");

  await expect(async () => {
    if (isMobile) await button.tap({ force: true });
    else await button.focus();
    await expect(page.getByRole("tooltip")).toContainText("Vorschau", { timeout: 2000 });
  }).toPass();
});
