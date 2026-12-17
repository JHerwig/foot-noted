import { adminClient, type TestUser } from "../../src/test-support/supabase";
import { insertSource } from "./sources";

// A ready source whose text is already split into one chunk on `pageNumber`.
export async function insertIndexedSource(
  user: TestUser,
  notebookId: string,
  name: string,
  text: string,
  pageNumber = 1,
): Promise<string> {
  const sourceId = await insertSource(user, notebookId, { name, page_count: pageNumber });
  const { error } = await adminClient().rpc("save_source_chunks", {
    p_source_id: sourceId,
    p_language: "german",
    p_chunks: [{ chunkIndex: 0, pageNumber, text }],
  });
  if (error) throw error;
  return sourceId;
}
