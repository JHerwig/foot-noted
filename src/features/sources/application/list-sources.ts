import { z } from "zod";
import type { SourceStatus } from "./upload-source";

export type DateOrigin = "xmp" | "info";

export type SourceSummary = {
  id: string;
  name: string;
  status: SourceStatus;
  pageCount: number | null;
  failureReason: string | null;
  originalDate: Date | null;
  originalDateOrigin: DateOrigin | null;
  // Pages of a ready source that have no text, e.g. scans. Absent means none.
  unreadablePages?: number[];
};

// Implemented by the infrastructure layer as the signed-in user, so only their sources are
// visible. Oldest first. Throws when the database is not reachable.
export type SourceReader = {
  listByNotebook(notebookId: string): Promise<SourceSummary[]>;
};

export type ListSourcesResult =
  { status: "ok"; sources: SourceSummary[] } | { status: "unavailable" };

const idSchema = z.uuid();

export async function listSources(
  notebookId: string,
  deps: { sources: SourceReader },
): Promise<ListSourcesResult> {
  if (!idSchema.safeParse(notebookId).success) return { status: "ok", sources: [] };

  try {
    return { status: "ok", sources: await deps.sources.listByNotebook(notebookId) };
  } catch {
    return { status: "unavailable" };
  }
}
