import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "../src/test-support/supabase";

test.afterAll(deleteCreatedUsers);

const PDF_HEADER = "%PDF-1.4\n";
const MEGABYTE = 1024 * 1024;
const DEFAULT_MAX_SOURCES = 20;
const OVER_THE_DEFAULT_SIZE_LIMIT = 21 * MEGABYTE;

async function signedInWithNotebook(page: Page, user: TestUser) {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Mit Quellen", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;

  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(user.username);
  await page.getByLabel("Passwort").fill(user.password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
  await page.goto(`/notebooks/${data.id}`);
  return data.id as string;
}

// On mobile the sources live in a sheet, on desktop in a column. The page must be hydrated, or the
// chosen file would be ignored.
async function openSources(page: Page, isMobile: boolean) {
  await page.waitForLoadState("networkidle");
  if (isMobile) await page.getByRole("button", { name: /#Quellen/ }).click();
  return page.locator("input[type=file]").last();
}

// The same panel sits in the column and the sheet, only one of them is visible.
const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

const pdf = (name: string, size = 400) => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.from(PDF_HEADER.padEnd(size, "x")),
});

test("a PDF is uploaded and appears as a source", async ({ page, isMobile }) => {
  await signedInWithNotebook(page, await createTestUser());
  const input = await openSources(page, isMobile);

  await input.setInputFiles(pdf("Mietvertrag.pdf"));

  await expect(visible(page, "Mietvertrag.pdf")).toBeVisible();
  await expect(visible(page, /In Verarbeitung|Bereit/)).toBeVisible();
});

test("a file that is not a PDF is rejected whatever it is called", async ({ page, isMobile }) => {
  await signedInWithNotebook(page, await createTestUser());
  const input = await openSources(page, isMobile);

  await input.setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("<html>not a pdf</html>"),
  });

  await expect(visible(page, "Das ist kein gültiges PDF.")).toBeVisible();
  await expect(visible(page, "fake.pdf")).toBeHidden();
});

test("a file above the size limit is refused with the limit named", async ({ page, isMobile }) => {
  await signedInWithNotebook(page, await createTestUser());
  const input = await openSources(page, isMobile);

  await input.setInputFiles(pdf("riesig.pdf", OVER_THE_DEFAULT_SIZE_LIMIT));

  await expect(
    visible(page, /Die Datei ist zu groß\. Erlaubt sind höchstens \d+ MB\./),
  ).toBeVisible();
});

test("a full notebook refuses another source and says what to do", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await signedInWithNotebook(page, user);
  const rows = Array.from({ length: DEFAULT_MAX_SOURCES }, (_, index) => ({
    notebook_id: notebookId,
    name: `Quelle ${index}.pdf`,
    storage_path: `${user.id}/${notebookId}/filler-${index}.pdf`,
    size_bytes: 10,
    status: "ready",
  }));
  const { error } = await adminClient().from("sources").insert(rows);
  if (error) throw error;
  await page.reload();
  const input = await openSources(page, isMobile);

  await input.setInputFiles(pdf("einmal-zu-viel.pdf"));

  await expect(visible(page, /bereits \d+ Quellen\. Lösche eine Quelle/)).toBeVisible();
});

test("the upload hint about training is shown before choosing a file", async ({
  page,
  isMobile,
}) => {
  await signedInWithNotebook(page, await createTestUser());
  await openSources(page, isMobile);

  await expect(visible(page, /zum Training verwendet werden/)).toBeVisible();
});
