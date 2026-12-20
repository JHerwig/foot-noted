import { adminClient } from "../../src/test-support/supabase";

export async function insertPages(sourceId: string, pages: string[]): Promise<void> {
  const { error } = await adminClient()
    .from("source_pages")
    .insert(pages.map((text, index) => ({ source_id: sourceId, page_number: index + 1, text })));
  if (error) throw error;
}
