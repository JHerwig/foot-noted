import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const KEY = `sk-ant-${"a1B2".repeat(8)}`;
const OTHER_KEY = `sk-ant-${"zZ9y".repeat(8)}`;

test("a user stores, replaces and deletes a key, and it never comes back to the page", async ({
  page,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Kein Key gespeichert.")).toBeVisible();

  await page.getByLabel("Claude-API-Key", { exact: true }).fill("nope");
  await page.getByRole("button", { name: "Key hinterlegen" }).click();
  await expect(page.getByText(/kein gültiger Claude-API-Key/)).toBeVisible();
  await expect(page.getByText("Kein Key gespeichert.")).toBeVisible();

  await page.getByLabel("Claude-API-Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Key hinterlegen" }).click();
  await expect(page.getByText("Key gespeichert.")).toBeVisible();
  await expect(page.getByLabel("Claude-API-Key ersetzen")).toHaveAttribute(
    "placeholder",
    "••••a1B2",
  );
  await expect(page.getByLabel("Claude-API-Key ersetzen")).toHaveValue("");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByLabel("Claude-API-Key ersetzen")).toHaveAttribute(
    "placeholder",
    "••••a1B2",
  );
  expect(await page.content()).not.toContain(KEY);

  const stored = await adminClient()
    .from("user_api_keys")
    .select("ciphertext")
    .eq("user_id", user.id);
  expect(JSON.stringify(stored.data)).not.toContain(KEY);

  await page.getByLabel("Claude-API-Key ersetzen").fill(OTHER_KEY);
  await page.getByRole("button", { name: "Key ersetzen" }).click();
  await expect(page.getByLabel("Claude-API-Key ersetzen")).toHaveAttribute(
    "placeholder",
    "••••zZ9y",
  );

  await page.getByRole("button", { name: "Key löschen" }).click();
  await expect(page.getByText("Key gelöscht.")).toBeVisible();
  await expect(page.getByText("Kein Key gespeichert.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Key löschen" })).toHaveCount(0);
});

test("the key of one user is not shown to another", async ({ page, browser, baseURL }) => {
  const owner = await createTestUser();
  await signIn(page, owner);
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Claude-API-Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Key hinterlegen" }).click();
  await expect(page.getByLabel("Claude-API-Key ersetzen")).toHaveAttribute(
    "placeholder",
    "••••a1B2",
  );

  const stranger = await browser.newContext({ baseURL });
  const strangerPage = await stranger.newPage();
  await signIn(strangerPage, await createTestUser());
  await strangerPage.goto("/profile");

  await expect(strangerPage.getByText("Kein Key gespeichert.")).toBeVisible();
  await expect(strangerPage.getByText("…a1B2")).toHaveCount(0);
  await stranger.close();
});
