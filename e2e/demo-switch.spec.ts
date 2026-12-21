import { expect, test, type Page } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { signInWithoutForm } from "./support/session";

// The shared demo is one notebook for the whole database, so this spec runs alone in the singleton
// project (see playwright.config.ts).
async function removeDemos() {
  const { error } = await adminClient().from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
}

test.beforeEach(removeDemos);
test.afterEach(removeDemos);
test.afterAll(deleteCreatedUsers);

const SWITCH = "Als Demo verwenden";

async function seedNotebook(
  ownerId: string,
  name: string,
  demoKind: "shared" | null = null,
): Promise<void> {
  const { error } = await adminClient()
    .from("notebooks")
    .insert({ name, owner_id: ownerId, demo_kind: demoKind });
  if (error) throw error;
}

async function openRename(page: Page, name: string) {
  await page.getByRole("button", { name: `${name} umbenennen` }).click();
  return page.getByRole("dialog");
}

test("an admin makes a notebook the demo when there is none, without a question", async ({
  page,
}) => {
  const admin = await createTestUser({ role: "admin" });
  await seedNotebook(admin.id, "Mietrecht");
  await signInWithoutForm(page, admin);

  const dialog = await openRename(page, "Mietrecht");
  await dialog.getByRole("switch", { name: SWITCH }).click();
  await dialog.getByRole("button", { name: "Speichern", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "Mietrecht öffnen" })).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Demo Notebook für alle anlegen" })).toBeHidden();
});

test("an admin swaps the demo after the question, and the old demo is private again", async ({
  page,
}) => {
  const first = await createTestUser({ role: "admin" });
  const second = await createTestUser({ role: "admin" });
  await seedNotebook(first.id, "Altes Demo", "shared");
  await seedNotebook(second.id, "Mietrecht");
  await signInWithoutForm(page, second);
  await expect(page.getByRole("link", { name: "Altes Demo öffnen" })).toBeVisible();

  const dialog = await openRename(page, "Mietrecht");
  await dialog.getByRole("switch", { name: SWITCH }).click();
  await dialog.getByRole("button", { name: "Speichern", exact: true }).click();

  await expect(dialog.getByText("Demo tauschen?")).toBeVisible();
  await expect(dialog).toContainText("Altes Demo");
  await dialog.getByRole("button", { name: "Tauschen" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "Altes Demo öffnen" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Mietrecht öffnen" })).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
});

test("going back from the question changes nothing", async ({ page }) => {
  const first = await createTestUser({ role: "admin" });
  const second = await createTestUser({ role: "admin" });
  await seedNotebook(first.id, "Altes Demo", "shared");
  await seedNotebook(second.id, "Mietrecht");
  await signInWithoutForm(page, second);

  const dialog = await openRename(page, "Mietrecht");
  await dialog.getByRole("switch", { name: SWITCH }).click();
  await dialog.getByRole("button", { name: "Speichern", exact: true }).click();
  await dialog.getByRole("button", { name: "Zurück" }).click();
  await dialog.getByRole("button", { name: "Abbrechen" }).click();

  await page.reload();
  await expect(page.getByRole("link", { name: "Altes Demo öffnen" })).toBeVisible();
});

test("an admin takes the demo back after the question, the card returns and users lose the offer", async ({
  page,
  browser,
}) => {
  const admin = await createTestUser({ role: "admin" });
  const user = await createTestUser();
  await seedNotebook(admin.id, "Demo", "shared");
  await signInWithoutForm(page, admin);

  const dialog = await openRename(page, "Demo");
  await dialog.getByRole("switch", { name: SWITCH }).click();
  await dialog.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(dialog.getByText("Demo zurücknehmen?")).toBeVisible();
  await expect(dialog).toContainText("keine Demo mehr");
  await dialog.getByRole("button", { name: "Ausschalten" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Demo Notebook für alle anlegen" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  const context = await browser.newContext();
  const userPage = await context.newPage();
  await signInWithoutForm(userPage, user);
  await expect(userPage.getByRole("button", { name: "Demo Notebook kopieren" })).toBeHidden();
  await context.close();
});

test("an ordinary user has no switch in the rename dialog", async ({ page }) => {
  const user = await createTestUser();
  await seedNotebook(user.id, "Mein Notebook");
  await signInWithoutForm(page, user);

  const dialog = await openRename(page, "Mein Notebook");

  await expect(dialog.getByRole("textbox")).toBeVisible();
  await expect(dialog.getByRole("switch")).toHaveCount(0);
});
