import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedPdfSource } from "./support/indexed-pdf";
import { signInWithoutForm } from "./support/session";
import { createNotebook, insertSource } from "./support/sources";

// There is one shared demo for the whole database, so this spec runs alone in its own project
// after the others (see playwright.config.ts).
async function removeDemos() {
  const { error } = await adminClient().from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
}

test.beforeEach(removeDemos);
test.afterEach(removeDemos);
test.afterAll(deleteCreatedUsers);

// More than the default storage quota of a user (MAX_USER_STORAGE_MB, 100).
const FULL_STORAGE_BYTES = 200 * 1024 * 1024;
const CREATE_CARD = "Demo Notebook für alle anlegen";

test("an admin creates the shared demo, which opens, and the card is gone afterwards", async ({
  page,
}) => {
  await signInWithoutForm(page, await createTestUser({ role: "admin" }));
  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();

  await page.getByRole("button", { name: CREATE_CARD }).click();

  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Demo", exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Alle Admins bearbeiten es");

  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(page.getByRole("button", { name: CREATE_CARD })).toBeHidden();
});

test("the card shows up above the notebooks of an admin and the demo comes first afterwards", async ({
  page,
}) => {
  const admin = await createTestUser({ role: "admin" });
  const owned = await adminClient()
    .from("notebooks")
    .insert({ name: "Privat", owner_id: admin.id });
  expect(owned.error).toBeNull();
  await signInWithoutForm(page, admin);

  const card = page.getByTestId("demo-card");
  const privateNotebook = page.getByRole("link", { name: "Privat öffnen" });
  await expect(card).toBeVisible();
  // First place of the grid: left of the notebook in the same row, or in a row above it.
  const [cardBox, notebookBox] = [await card.boundingBox(), await privateNotebook.boundingBox()];
  expect(cardBox && notebookBox && cardBox.y <= notebookBox.y && cardBox.x < notebookBox.x).toBe(
    true,
  );

  await card.getByRole("button", { name: CREATE_CARD }).click();
  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();

  const open = page.getByRole("link", { name: /öffnen$/ });
  await expect(open.first()).toHaveAccessibleName("Demo öffnen");
  await expect(open.nth(1)).toHaveAccessibleName("Privat öffnen");
});

test("another admin sees the shared demo with its badge and no card", async ({ page }) => {
  await signInWithoutForm(page, await createTestUser({ role: "admin" }));
  await page.getByRole("button", { name: CREATE_CARD }).click();
  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/);

  const context = await page.context().browser()!.newContext();
  const second = await context.newPage();
  await signInWithoutForm(second, await createTestUser({ role: "admin" }));

  await expect(second.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(second.locator("span").getByText("Demo", { exact: true })).toBeVisible();
  await expect(second.getByRole("button", { name: CREATE_CARD })).toBeHidden();
  await context.close();
});

test("an ordinary user is not offered the demo", async ({ page }) => {
  await signInWithoutForm(page, await createTestUser());

  await expect(page.getByRole("heading", { name: "Noch keine Notebooks" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Demo Notebook/ })).toBeHidden();
});

const SENTENCE = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const QUESTION = "Wie lang ist die Kündigungsfrist?";
const COPY_CARD = "Demo Notebook kopieren";

// A shared demo of an admin with one real PDF of two pages and one answered question about it.
async function seedSharedDemo() {
  const owner = await createTestUser({ role: "admin" });
  const notebook = await adminClient()
    .from("notebooks")
    .insert({ name: "Demo", owner_id: owner.id, demo_kind: "shared" })
    .select("id")
    .single();
  if (notebook.error) throw notebook.error;
  const sourceId = await insertIndexedPdfSource(
    owner,
    notebook.data.id as string,
    "Mietvertrag.pdf",
    [
      "Auf dieser Seite steht nur die Einleitung des Vertrags.",
      `${SENTENCE} Sie ist schriftlich zu erklären.`,
    ],
  );
  const exchange = await adminClient()
    .from("chat_exchanges")
    .insert({
      notebook_id: notebook.data.id,
      question: QUESTION,
      result: {
        status: "answered",
        answers: [
          {
            text: "Drei Monate zum Monatsende.",
            citations: [
              { sourceId, sourceName: "Mietvertrag.pdf", pageNumber: 2, quote: SENTENCE },
            ],
          },
        ],
        understood: QUESTION,
        rewritten: false,
        sources: [
          {
            sourceId,
            sourceName: "Mietvertrag.pdf",
            status: "found",
            hits: [{ pageNumber: 2, chunkIndex: 1, text: "", rank: 1 }],
          },
        ],
      },
    });
  if (exchange.error) throw exchange.error;
}

test("a user copies the demo with its source and history, and a citation of the copy marks the place", async ({
  page,
}) => {
  await seedSharedDemo();
  await signInWithoutForm(page, await createTestUser());

  await page.getByRole("button", { name: COPY_CARD }).click();

  await expect(page).toHaveURL(/\/notebooks\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Demo", exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(page.getByText("Mietvertrag.pdf").first()).toBeVisible();
  await expect(page.getByText(QUESTION).first()).toBeVisible();

  await page.getByRole("list", { name: "Belege" }).getByRole("button").first().click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("2");
  await expect(viewer.locator("mark")).toHaveText(SENTENCE);

  await page.getByRole("link", { name: "Zurück zu den Notebooks" }).click();
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeVisible();
  await expect(page.getByRole("button", { name: COPY_CARD })).toBeHidden();
});

test("a user whose storage is full gets no copy and is told why", async ({ page }) => {
  await seedSharedDemo();
  const user = await createTestUser();
  const own = await createNotebook(user, "Voll");
  await insertSource(user, own, { name: "Riesig.pdf", size_bytes: FULL_STORAGE_BYTES });
  await signInWithoutForm(page, user);

  await page.getByRole("button", { name: COPY_CARD }).click();

  await expect(page.getByText("Dein Speicher reicht für das Demo-Notebook nicht.")).toBeVisible();
  await expect(page).toHaveURL(/\/notebooks$/);
  await expect(page.getByRole("link", { name: "Demo öffnen" })).toBeHidden();
});
