import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { signIn } from "./support/sign-in";
import { signInWithoutForm } from "./support/session";

test.afterAll(deleteCreatedUsers);

test("the admin sees the disabled provider placeholder with the preview hint", async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  await page.goto("/profile");
  const button = page.getByRole("button", { name: "+ KI-Provider hinzufügen" });
  const requests: string[] = [];
  // Next.js prefetches linked pages as GET `_rsc` requests on its own, those are not from the button.
  page.on("request", (request) => {
    if (request.method() !== "GET" || !request.url().includes("_rsc="))
      requests.push(request.url());
  });

  await expect(page.getByText("KI-Provider (Vorschau)")).toBeVisible();
  await expect(button).toHaveAttribute("aria-disabled", "true");
  if (!isMobile) {
    await button.focus();
    await expect(page.getByRole("tooltip")).toContainText(
      "Vorschau: Mehrere KI-Provider sind noch nicht verfügbar.",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();
  }

  await button.click({ force: true });
  await expect(page.getByRole("tooltip")).toContainText("Vorschau");
  expect(requests).toEqual([]);
});

test("an ordinary user does not see the provider placeholder", async ({ page }) => {
  const user = await createTestUser();
  await signInWithoutForm(page, { username: user.username, password: user.password });
  await page.goto("/profile");

  await expect(page.getByRole("heading", { name: "Profil" })).toBeVisible();
  await expect(page.getByText("KI-Provider (Vorschau)")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "+ KI-Provider hinzufügen" })).toHaveCount(0);
});
