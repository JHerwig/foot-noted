import { expect } from "@playwright/test";
import { makePdf } from "../../src/test-support/pdf";
import { adminClient, type TestUser } from "../../src/test-support/supabase";
import { insertSource } from "./sources";

const BUCKET = "sources";
// Wide enough for a few sentences in one line, which pdf.js would otherwise cut off.
const PAGE_WIDTH = 1200;

// A ready source with its real PDF in the bucket and the text of every page in the search index.
export async function insertIndexedPdfSource(
  user: TestUser,
  notebookId: string,
  name: string,
  pages: string[],
): Promise<string> {
  const storagePath = `${user.id}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const upload = await adminClient()
    .storage.from(BUCKET)
    .upload(storagePath, makePdf(pages, { pageWidth: PAGE_WIDTH }), {
      contentType: "application/pdf",
    });
  if (upload.error) throw upload.error;

  const sourceId = await insertSource(user, notebookId, {
    name,
    storage_path: storagePath,
    page_count: pages.length,
  });
  const { error } = await adminClient().rpc("save_source_chunks", {
    p_source_id: sourceId,
    p_language: "german",
    p_chunks: pages.map((text, index) => ({ chunkIndex: index, pageNumber: index + 1, text })),
  });
  if (error) throw error;
  return sourceId;
}

// "Bereit" shows as soon as the text is extracted, the search index follows a moment later. A
// question asked in between finds nothing, so a test that uploads for real waits for the index.
export async function waitUntilIndexed(user: Pick<TestUser, "id">) {
  await expect
    .poll(async () => {
      const { count, error } = await adminClient()
        .from("source_chunks")
        .select("id, sources!inner(notebooks!inner(owner_id))", { count: "exact", head: true })
        .eq("sources.notebooks.owner_id", user.id);
      if (error) throw error;
      return count;
    })
    .toBeGreaterThan(0);
}
