import { expect, test, type Page } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const PDF_HEADER = "%PDF-1.4\n";
const MEGABYTE = 1024 * 1024;
const DEFAULT_QUOTA_BYTES = 100 * MEGABYTE;
const FILE_BYTES = 400;
const DROP_HINT = "PDFs hier ablegen";

const pdf = (name: string) => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.from(PDF_HEADER.padEnd(FILE_BYTES, "x")),
});

async function openNotebook(page: Page, isMobile: boolean, quotaLeftBytes = DEFAULT_QUOTA_BYTES) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  if (quotaLeftBytes < DEFAULT_QUOTA_BYTES) {
    const { error } = await adminClient()
      .from("sources")
      .insert({
        notebook_id: notebookId,
        name: "Belegt.pdf",
        storage_path: `${user.id}/${notebookId}/filler.pdf`,
        size_bytes: DEFAULT_QUOTA_BYTES - quotaLeftBytes,
        status: "ready",
      });
    if (error) throw error;
  }
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await openSources(page, isMobile);
  return page.locator("input[type=file]").last();
}

const uploadButton = (page: Page) =>
  page
    .getByRole("button", { name: /\+ PDF hochladen|PDFs hier ablegen/ })
    .filter({ visible: true });

function dataTransferWith(page: Page, kind: "pdfs" | "text") {
  return page.evaluateHandle(
    ({ header, size, fileKind }) => {
      const transfer = new DataTransfer();
      if (fileKind === "text") transfer.setData("text/plain", "kein Dateiinhalt");
      else {
        for (const name of ["Erste.pdf", "Zweite.pdf"]) {
          transfer.items.add(
            new File([header.padEnd(size, "x")], name, { type: "application/pdf" }),
          );
        }
      }
      return transfer;
    },
    { header: PDF_HEADER, size: FILE_BYTES, fileKind: kind },
  );
}

test("several selected PDFs each become a source", async ({ page, isMobile }) => {
  const input = await openNotebook(page, isMobile);

  await input.setInputFiles([pdf("Eins.pdf"), pdf("Zwei.pdf"), pdf("Drei.pdf")]);

  for (const name of ["Eins.pdf", "Zwei.pdf", "Drei.pdf"]) {
    await expect(visible(page, name)).toBeVisible();
  }
});

test("a file that is no PDF is named while the others are uploaded", async ({ page, isMobile }) => {
  const input = await openNotebook(page, isMobile);
  const notAPdf = { name: "Kaputt.pdf", mimeType: "application/pdf", buffer: Buffer.from("Text") };

  await input.setInputFiles([pdf("Gut.pdf"), notAPdf, pdf("Auch-gut.pdf")]);

  await expect(visible(page, "Gut.pdf")).toBeVisible();
  await expect(visible(page, "Auch-gut.pdf")).toBeVisible();
  await expect(visible(page, /Kaputt\.pdf: Das ist kein gültiges PDF/)).toBeVisible();
});

test("a full storage stops the selection and keeps what was already uploaded", async ({
  page,
  isMobile,
}) => {
  const input = await openNotebook(page, isMobile, FILE_BYTES + 100);

  await input.setInputFiles([pdf("Passt.pdf"), pdf("Zu-viel.pdf"), pdf("Nie-hochgeladen.pdf")]);

  await expect(visible(page, "Passt.pdf")).toBeVisible();
  await expect(visible(page, /Dafür fehlen .* MB Speicher/)).toBeVisible();
  await expect(visible(page, /2 von 3 Dateien wurden nicht hochgeladen/)).toBeVisible();
  await expect(visible(page, "Zu-viel.pdf")).toBeHidden();
  await expect(visible(page, "Nie-hochgeladen.pdf")).toBeHidden();
  await expect(uploadButton(page)).toBeEnabled();
});

test("PDFs dropped on the button are uploaded", async ({ page, isMobile }) => {
  test.skip(isMobile, "There is no drag and drop on mobile.");
  await openNotebook(page, isMobile);
  const button = uploadButton(page);
  const files = await dataTransferWith(page, "pdfs");

  await button.dispatchEvent("dragenter", { dataTransfer: files });
  await expect(button).toHaveText(DROP_HINT);
  await button.dispatchEvent("dragover", { dataTransfer: files });
  await button.dispatchEvent("drop", { dataTransfer: files });

  await expect(visible(page, "Erste.pdf")).toBeVisible();
  await expect(visible(page, "Zweite.pdf")).toBeVisible();
  await expect(button).toHaveText("+ PDF hochladen");
});

test("the drop state ends when the drag leaves the button", async ({ page, isMobile }) => {
  test.skip(isMobile, "There is no drag and drop on mobile.");
  await openNotebook(page, isMobile);
  const button = uploadButton(page);
  const files = await dataTransferWith(page, "pdfs");

  await button.dispatchEvent("dragenter", { dataTransfer: files });
  await expect(button).toHaveText(DROP_HINT);
  await button.dispatchEvent("dragleave", { dataTransfer: files });

  await expect(button).toHaveText("+ PDF hochladen");
});

test("dragged text does not change the button and is not uploaded", async ({ page, isMobile }) => {
  test.skip(isMobile, "There is no drag and drop on mobile.");
  await openNotebook(page, isMobile);
  const button = uploadButton(page);
  const text = await dataTransferWith(page, "text");

  await button.dispatchEvent("dragenter", { dataTransfer: text });
  await expect(button).toHaveText("+ PDF hochladen");
  await button.dispatchEvent("drop", { dataTransfer: text });

  await expect(visible(page, "Noch keine Quellen.")).toBeVisible();
});

test("the button still opens the file dialog", async ({ page, isMobile }) => {
  await openNotebook(page, isMobile);

  const chooser = page.waitForEvent("filechooser");
  await uploadButton(page).click();

  expect((await chooser).isMultiple()).toBe(true);
});

test("the button counts the files that are through while a selection uploads", async ({
  page,
  isMobile,
}) => {
  const input = await openNotebook(page, isMobile);
  await page.route(/\/storage\/v1\/object\/upload\/sign\//, (route) =>
    new Promise((resolve) => setTimeout(resolve, 600)).then(() => route.continue()),
  );

  await input.setInputFiles([pdf("Eins.pdf"), pdf("Zwei.pdf"), pdf("Drei.pdf")]);

  await expect(
    page.getByRole("button", { name: /Wird hochgeladen … \(\d\/3\)/ }).filter({ visible: true }),
  ).toBeVisible();
  await expect(uploadButton(page)).toHaveText("+ PDF hochladen");
  await expect(visible(page, "Drei.pdf")).toBeVisible();
});
