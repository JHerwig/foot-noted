import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "../src/test-support/supabase";

test.afterAll(deleteCreatedUsers);

async function signInAs(page: Page, user: TestUser) {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
}

async function createNotebook(page: Page, name: string) {
  await page.getByRole("button", { name: "Notebook anlegen", exact: true }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
}

test("a new user sees the empty state and can create notebooks, newest first", async ({ page }) => {
  await signInAs(page, await createTestUser());
  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();

  await createNotebook(page, "Erstes Notebook");
  await expect(page.getByRole("link", { name: "Erstes Notebook öffnen" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeHidden();

  await createNotebook(page, "  Zweites Notebook ");
  const cards = page.getByRole("link", { name: /öffnen$/ });
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAccessibleName("Zweites Notebook öffnen");
  await expect(page.getByText("0 Quellen · 0 Fragen").first()).toBeVisible();
});

test("an invalid name is explained and nothing is created", async ({ page }) => {
  await signInAs(page, await createTestUser());

  await createNotebook(page, "   ");
  await expect(page.getByText("Bitte gib einen Namen ein.")).toBeVisible();

  await page.getByLabel("Name").fill("a".repeat(81));
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  await expect(page.getByText("Der Name darf höchstens 80 Zeichen lang sein.")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();
});

test("the demo notebook is announced but not available yet", async ({ page, isMobile }) => {
  await signInAs(page, await createTestUser());

  const demo = page.getByRole("button", { name: "Demo Notebook anlegen" });
  await expect(demo).toHaveAttribute("aria-disabled", "true");
  // A fresh load, so that the earlier mouse click does not count as the last input method:
  // tooltips open on keyboard focus only.
  await page.reload();
  await expect(async () => {
    if (isMobile) await demo.tap({ force: true });
    else await demo.focus();
    await expect(page.getByRole("tooltip")).toContainText("späteren Version", { timeout: 2000 });
  }).toPass();
});

test("a notebook opens by its card, and strangers find nothing", async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = await createTestUser();
  await signInAs(page, owner);
  await createNotebook(page, "Privates Notebook");
  await page.getByRole("link", { name: "Privates Notebook öffnen" }).click();
  await expect(page.getByRole("heading", { name: "Privates Notebook" })).toBeVisible();
  const url = page.url();

  const strangerContext = await browser.newContext({ baseURL });
  const strangerPage = await strangerContext.newPage();
  await signInAs(strangerPage, await createTestUser());
  await strangerPage.goto(url);
  await expect(strangerPage.getByRole("heading", { name: "Nicht gefunden" })).toBeVisible();
  await expect(strangerPage.getByText("Privates Notebook")).toBeHidden();
  await strangerContext.close();

  const { data } = await adminClient().from("notebooks").select("id").eq("owner_id", owner.id);
  expect(data).toHaveLength(1);
});

test("something that is not an id is not found, too", async ({ page }) => {
  await signInAs(page, await createTestUser());

  await page.goto("/notebooks/beispiel");

  await expect(page.getByRole("heading", { name: "Nicht gefunden" })).toBeVisible();
});

test("a notebook card shows how many sources the notebook has", async ({ page }) => {
  const user = await createTestUser();
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Mit Quellen", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const rows = [1, 2].map((index) => ({
    notebook_id: data.id as string,
    name: `Quelle ${index}.pdf`,
    storage_path: `${user.id}/${data.id as string}/filler-${index}.pdf`,
    size_bytes: 10,
    status: "ready",
  }));
  const inserted = await adminClient().from("sources").insert(rows);
  if (inserted.error) throw inserted.error;

  await signInAs(page, user);

  await expect(page.getByText("2 Quellen · 0 Fragen")).toBeVisible();
});

test("a notebook card shows the storage its sources occupy", async ({ page }) => {
  const user = await createTestUser();
  const withSources = await adminClient()
    .from("notebooks")
    .insert({ name: "Gross", owner_id: user.id })
    .select("id")
    .single();
  if (withSources.error) throw withSources.error;
  const empty = await adminClient().from("notebooks").insert({ name: "Leer", owner_id: user.id });
  if (empty.error) throw empty.error;
  const megabyte = 1024 * 1024;
  const rows = [3 * megabyte, megabyte / 2].map((sizeBytes, index) => ({
    notebook_id: withSources.data.id as string,
    name: `Quelle ${index}.pdf`,
    storage_path: `${user.id}/${withSources.data.id as string}/storage-${index}.pdf`,
    size_bytes: sizeBytes,
    status: "ready",
  }));
  const inserted = await adminClient().from("sources").insert(rows);
  if (inserted.error) throw inserted.error;

  await signInAs(page, user);

  await expect(page.getByText("3,5 MB", { exact: true })).toBeVisible();
  await expect(page.getByText("0 MB", { exact: true })).toBeVisible();
});
