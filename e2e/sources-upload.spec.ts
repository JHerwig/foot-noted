import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "../src/test-support/supabase";
import { enterEditMode } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const PDF_HEADER = "%PDF-1.4\n";
const MEGABYTE = 1024 * 1024;
const DEFAULT_QUOTA_BYTES = 100 * MEGABYTE;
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
  else await enterEditMode(page);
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

async function occupy(user: TestUser, notebookId: string, sizeBytes: number) {
  const { error } = await adminClient()
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name: "Belegt.pdf",
      storage_path: `${user.id}/${notebookId}/filler.pdf`,
      size_bytes: sizeBytes,
      status: "ready",
    });
  if (error) throw error;
}

test("used-up storage refuses another source and says what is missing", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const notebookId = await signedInWithNotebook(page, user);
  await occupy(user, notebookId, DEFAULT_QUOTA_BYTES - 100);
  await page.reload();
  const input = await openSources(page, isMobile);

  await input.setInputFiles(pdf("einmal-zu-viel.pdf"));

  await expect(
    visible(page, /Dafür fehlen [\d,]+ MB Speicher \(100 von 100 MB belegt\)\. Lösche Quellen/),
  ).toBeVisible();
  await expect(visible(page, "einmal-zu-viel.pdf")).toBeHidden();
});

test("the used storage is shown and grows with an accepted upload", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await signedInWithNotebook(page, user);
  await occupy(user, notebookId, 90 * MEGABYTE);
  await page.reload();
  const input = await openSources(page, isMobile);
  await expect(visible(page, "90 MB von 100 MB belegt")).toBeVisible();

  await input.setInputFiles(pdf("fuenf-megabyte.pdf", 5 * MEGABYTE));

  await expect(visible(page, "95 MB von 100 MB belegt")).toBeVisible();
});

test("the storage of a user is counted over all of their notebooks", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await signedInWithNotebook(page, user);
  await occupy(user, notebookId, DEFAULT_QUOTA_BYTES);
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Zweites", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  await page.goto(`/notebooks/${data.id as string}`);
  const input = await openSources(page, isMobile);

  await input.setInputFiles(pdf("anderes-notebook.pdf"));

  await expect(visible(page, /Dafür fehlen/)).toBeVisible();
});

test("the upload hint about training is shown before choosing a file", async ({
  page,
  isMobile,
}) => {
  await signedInWithNotebook(page, await createTestUser());
  await openSources(page, isMobile);

  await expect(visible(page, /zum Training verwendet werden/)).toBeVisible();
});

test("every source shows how much storage it occupies", async ({ page, isMobile }) => {
  const user = await createTestUser();
  const notebookId = await signedInWithNotebook(page, user);
  const rows = [5 * MEGABYTE, MEGABYTE / 2].map((sizeBytes, index) => ({
    notebook_id: notebookId,
    name: `Groesse ${index}.pdf`,
    storage_path: `${user.id}/${notebookId}/size-${index}.pdf`,
    size_bytes: sizeBytes,
    status: "ready",
  }));
  const { error } = await adminClient().from("sources").insert(rows);
  if (error) throw error;
  await page.reload();
  await openSources(page, isMobile);

  await expect(visible(page, /^5 MB$/)).toBeVisible();
  await expect(visible(page, /^0,5 MB$/)).toBeVisible();
});
