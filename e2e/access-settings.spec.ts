import { expect, test } from "@playwright/test";
import { DEFAULT_ACCESS_SETTINGS } from "../src/features/access";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signIn as signInAdmin } from "./support/sign-in";
import { signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

// The settings are shared by the whole database, so each test puts them back.
test.afterEach(async () => {
  for (const [access, scope] of Object.entries(DEFAULT_ACCESS_SETTINGS)) {
    await adminClient().from("access_settings").update({ scope }).eq("access", access);
  }
});

const GROQ_SETTING = "Groq nur für freigegebene Nutzer";

test("an admin restricts an access, and it applies at once and after a reload", async ({
  page,
}) => {
  await signInAdmin(page);
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("checkbox", { name: GROQ_SETTING })).not.toBeChecked();

  await page.getByRole("checkbox", { name: GROQ_SETTING }).check();
  await expect(page.getByRole("checkbox", { name: GROQ_SETTING })).toBeChecked();
  await expect
    .poll(async () => {
      const { data } = await adminClient()
        .from("access_settings")
        .select("scope")
        .eq("access", "groq")
        .single();
      return data?.scope;
    })
    .toBe("approved");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("checkbox", { name: GROQ_SETTING })).toBeChecked();
});

test("an ordinary user sees the access list but no setting, and Groq follows the admin", async ({
  page,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("checkbox", { name: "Groq", exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: GROQ_SETTING })).toHaveCount(0);

  await adminClient().from("access_settings").update({ scope: "approved" }).eq("access", "groq");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("checkbox", { name: "Groq", exact: true })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Groq", exact: true })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});
