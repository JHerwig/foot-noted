import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const labels = (page: import("@playwright/test").Page) => page.locator("li label");

test("a user reorders and switches off accesses, and the choice survives a reload", async ({
  page,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await expect(labels(page)).toHaveText([
    "Eigener Claude-Key",
    "Admins Claude-Key",
    "Cloudflare",
    "Groq",
  ]);

  await page.getByRole("button", { name: "Groq nach oben" }).click();
  await page.getByRole("checkbox", { name: "Cloudflare" }).uncheck();
  await expect(labels(page)).toHaveText([
    "Eigener Claude-Key",
    "Admins Claude-Key",
    "Groq",
    "Cloudflare",
  ]);

  await expect
    .poll(async () => {
      const { data } = await adminClient()
        .from("access_preferences")
        .select("access_order, inactive")
        .eq("user_id", user.id)
        .maybeSingle();
      return data && [data.access_order[2], data.inactive[0]];
    })
    .toEqual(["groq", "cloudflare"]);

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(labels(page)).toHaveText([
    "Eigener Claude-Key",
    "Admins Claude-Key",
    "Groq",
    "Cloudflare",
  ]);
  await expect(page.getByRole("checkbox", { name: "Cloudflare" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Groq" })).toBeChecked();
});
