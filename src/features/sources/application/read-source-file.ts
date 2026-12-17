import { z } from "zod";
import type { SourceDownloader } from "./process-source";
import type { SourceRepository } from "./upload-source";

const idSchema = z.uuid();

export type ReadSourceFileResult =
  | { status: "found"; bytes: Uint8Array; name: string }
  | { status: "not-found" }
  | { status: "unavailable" };

// Only the owner gets the file, and only once it was processed: a file that is still being
// checked has not been shown to be a PDF yet. A foreign source looks exactly like a missing one.
export async function readSourceFile(
  sourceId: string,
  ctx: {
    ownerId: string;
    sources: Pick<SourceRepository, "findOwned">;
    files: SourceDownloader;
  },
): Promise<ReadSourceFileResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "not-found" };

  try {
    const source = await ctx.sources.findOwned(sourceId, ctx.ownerId);
    if (source?.status !== "ready") return { status: "not-found" };

    const bytes = await ctx.files.download(source.storagePath);
    return bytes ? { status: "found", bytes, name: source.name } : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
