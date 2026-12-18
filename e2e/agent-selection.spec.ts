import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const KEY = `sk-ant-${"a1B2".repeat(8)}`;

async function open(
  page: import("@playwright/test").Page,
  userId: string,
  user: Parameters<typeof signIn>[1],
) {
  const notebookId = await createNotebook({ ...user, id: userId });
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
}

test("a user without a key or approval sees the agents greyed out", async ({ page }) => {
  const user = await createTestUser();
  await open(page, user.id, user);

  await page.getByRole("button", { name: /Agent:/ }).click();
  const list = page.getByRole("list", { name: "Agenten" });

  await expect(page.getByRole("button", { name: "Agent: Kein Agent" })).toBeVisible();
  await expect(list.getByRole("button", { name: /Claude/ }).first()).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(list.getByRole("button", { name: /Free Tier/ }).first()).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  for (const name of ["OpenAI", "OpenRouter", "Local LLM"]) {
    await expect(list.getByRole("button", { name, exact: true })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  }
});

test("a key makes Claude available, an approval the free tier, and the choice stays", async ({
  page,
}) => {
  const user = await createTestUser();
  await open(page, user.id, user);

  await page.getByRole("button", { name: /Agent:/ }).click();
  await page.getByRole("button", { name: "Claude einrichten" }).click();
  await page.getByLabel("Claude-API-Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Key hinterlegen" }).click();
  await expect(page.getByText("…a1B2")).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Agent: Claude" })).toBeVisible();

  await adminClient().from("profiles").update({ operator_key_approved: true }).eq("id", user.id);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Agent:/ }).click();
  await page
    .getByRole("list", { name: "Agenten" })
    .getByRole("button", { name: /Free Tier/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: "Agent: Free Tier" })).toBeVisible();

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Agent: Free Tier" })).toBeVisible();

  await page.getByLabel("Frage", { exact: true }).fill("Gibt es etwas?");
  await expect(page.getByRole("button", { name: "Fragen", exact: true })).toBeEnabled();
});

test("an agent that is not available cannot be chosen", async ({ page }) => {
  const user = await createTestUser();
  await open(page, user.id, user);

  await page.getByRole("button", { name: /Agent:/ }).click();
  await page
    .getByRole("list", { name: "Agenten" })
    .getByRole("button", { name: /Free Tier/ })
    .first()
    .click({ force: true });

  await expect(page.getByRole("button", { name: "Agent: Kein Agent" })).toBeVisible();
  const { data } = await adminClient()
    .from("profiles")
    .select("preferred_agent")
    .eq("id", user.id)
    .single();
  expect(data?.preferred_agent).toBeNull();
});
