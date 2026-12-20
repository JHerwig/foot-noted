import { adminClient, type TestUser } from "../../src/test-support/supabase";
import { makePdf } from "../../src/test-support/pdf";
import { insertSource } from "./sources";

const BUCKET = "sources";

// A ready source whose real PDF is in the bucket, one page per entry of `pages`.
export async function insertPdfSource(
  user: Pick<TestUser, "id">,
  notebookId: string,
  name: string,
  pages: string[],
): Promise<string> {
  const storagePath = `${user.id}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const { error } = await adminClient()
    .storage.from(BUCKET)
    .upload(storagePath, makePdf(pages), { contentType: "application/pdf" });
  if (error) throw error;
  return insertSource(user, notebookId, {
    name,
    storage_path: storagePath,
    page_count: pages.length,
  });
}
