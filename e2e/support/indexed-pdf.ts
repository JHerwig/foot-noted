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
