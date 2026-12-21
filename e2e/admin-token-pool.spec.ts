import { expect, test } from "@playwright/test";
import { adminClient } from "../src/test-support/supabase";
import { signIn } from "./support/sign-in";

let original: { token_limit: number; window_seconds: number } | null = null;

test.beforeAll(async () => {
  const { data } = await adminClient().from("operator_token_pool").select("*").single();
  original = data;
});

// The pool is one row for the whole installation, so the settings are put back.
test.afterAll(async () => {
  if (!original) return;
  await adminClient()
    .from("operator_token_pool")
    .update({ token_limit: original.token_limit, window_seconds: original.window_seconds })
    .eq("id", true);
});

test("the admin sets the limit and the window of the shared token pool", async ({ page }) => {
  await signIn(page);
  await page.goto("/users");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("progressbar", { name: "Verbrauchtes Token-Kontingent" }),
  ).toBeVisible();

  await page.getByLabel("Limit (Tokens)").fill("0");
  await page.getByLabel("Zeitfenster (Stunden)").fill("1000");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText(/Gib eine ganze Zahl zwischen 1 und/)).toBeVisible();
  await expect(page.getByText(/Gib ganze Stunden zwischen 1 und 720 ein/)).toBeVisible();

  await page.getByLabel("Limit (Tokens)").fill("123456");
  await page.getByLabel("Zeitfenster (Stunden)").fill("12");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Kontingent gespeichert.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Limit (Tokens)")).toHaveValue("123456");
  await expect(page.getByLabel("Zeitfenster (Stunden)")).toHaveValue("12");
  await expect(page.getByText(/von 123\.456 Tokens verbraucht/)).toBeVisible();
});
