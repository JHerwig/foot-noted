import { expect, type Page } from "@playwright/test";
import { adminClient, type TestUser } from "../../src/test-support/supabase";

export async function createNotebook(user: TestUser, name = "Mit Quellen"): Promise<string> {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name, owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function signIn(page: Page, user: TestUser) {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
}

export async function insertSource(
  user: Pick<TestUser, "id">,
  notebookId: string,
  fields: Record<string, unknown> & { name: string },
): Promise<string> {
  const { data, error } = await adminClient()
    .from("sources")
    .insert({
      notebook_id: notebookId,
      storage_path: `${user.id}/${notebookId}/${crypto.randomUUID()}.pdf`,
      size_bytes: 10,
      status: "ready",
      ...fields,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

// From existing sources on, the desktop column starts in view mode, without upload and delete
// buttons. The switch only exists once the page is hydrated, so wait for it (or for the upload
// input of a notebook that starts in edit mode) before looking.
export async function enterEditMode(page: Page) {
  const edit = page.getByRole("button", { name: "Quellen bearbeiten" });
  await edit.or(page.locator("input[type=file]")).first().waitFor({ state: "attached" });
  if (await edit.isVisible()) await edit.click();
}

// On mobile the sources live in a sheet, on desktop in a column. The sheet slides in, so the
// position of its content is only stable once the animations have finished.
export async function openSources(page: Page, isMobile: boolean) {
  await page.waitForLoadState("networkidle");
  if (!isMobile) {
    await enterEditMode(page);
    return;
  }
  await page.getByRole("button", { name: /#Quellen/ }).click();
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState === "finished"),
  );
}

// The same panel sits in the column and the sheet, only one of them is visible.
export const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();
