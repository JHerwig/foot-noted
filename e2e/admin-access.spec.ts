import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { adminClient } from "../src/test-support/supabase";
import { signIn } from "./support/sign-in";

const usernamePrefix = "e2e-adm-";

test.afterAll(async () => {
  const admin = adminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const stale = data.users.filter((user) => user.email?.startsWith(usernamePrefix));
  await Promise.all(stale.map((user) => admin.auth.admin.deleteUser(user.id)));
});

test("an admin sees the user screen and can open it", async ({ page, isMobile }) => {
  await signIn(page);

  if (isMobile) {
    await page.getByRole("button", { name: "Mehr" }).click();
    await expect(page.getByRole("link", { name: "User" })).toBeVisible();
  } else {
    await expect(page.getByRole("link", { name: "User" })).toBeVisible();
  }
  await page.goto("/users");
  await expect(page.getByRole("heading", { name: "User" })).toBeVisible();
});

test("an ordinary user neither sees the user screen nor can open it", async ({
  page,
  isMobile,
}) => {
  await page.goto("/register");
  await page.getByLabel("Benutzername").fill(`${usernamePrefix}${randomUUID().slice(0, 8)}`);
  await page.getByLabel("Passwort").fill("e2e-correct-horse");
  await page.getByRole("button", { name: "Registrieren", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);

  if (isMobile) await page.getByRole("button", { name: "Mehr" }).click();
  await expect(page.getByRole("link", { name: "User" })).toHaveCount(0);
  if (isMobile) await page.keyboard.press("Escape");

  await page.goto("/users");
  await expect(page).toHaveURL(/\/notebooks$/);
});
