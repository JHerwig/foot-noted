import { z } from "zod";

export type SearchHit = {
  sourceId: string;
  sourceName: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  rank: number;
};

// Implemented by the infrastructure layer as the signed-in user, so only their sources can be
// found whatever notebook id is passed. Best match first. Throws when the database fails.
export type ChunkSearch = {
  search(notebookId: string, query: string, limit: number): Promise<SearchHit[]>;
};

export type SearchSourcesResult = { status: "ok"; hits: SearchHit[] } | { status: "unavailable" };

export const DEFAULT_SEARCH_LIMIT = 8;

const idSchema = z.uuid();

export async function searchSources(
  input: { notebookId: string; query: string; limit?: number },
  deps: { chunks: ChunkSearch },
): Promise<SearchSourcesResult> {
  const query = input.query.trim();
  if (query === "" || !idSchema.safeParse(input.notebookId).success) {
    return { status: "ok", hits: [] };
  }

  try {
    const hits = await deps.chunks.search(
      input.notebookId,
      query,
      input.limit ?? DEFAULT_SEARCH_LIMIT,
    );
    return { status: "ok", hits };
  } catch {
    return { status: "unavailable" };
  }
}
