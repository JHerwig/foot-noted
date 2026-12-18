import { z } from "zod";
import type { SourceRepository, SourceStorage } from "./upload-source";

export type DeleteSourceResult =
  { status: "deleted" } | { status: "not-found" } | { status: "unavailable" };

const idSchema = z.uuid();

// The file goes first. If that fails, the source stays in the list and can be deleted again,
// instead of leaving a file behind that nothing points to. Rows with the text and the index
// follow the source (`on delete cascade`).
export async function deleteSource(
  sourceId: string,
  ctx: {
    ownerId: string;
    sources: Pick<SourceRepository, "findOwned" | "remove">;
    storage: Pick<SourceStorage, "remove">;
  },
): Promise<DeleteSourceResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "not-found" };

  try {
    const source = await ctx.sources.findOwned(sourceId, ctx.ownerId);
    if (!source) return { status: "not-found" };

    await ctx.storage.remove(source.storagePath);
    await ctx.sources.remove(source.id);
    return { status: "deleted" };
  } catch {
    return { status: "unavailable" };
  }
}
