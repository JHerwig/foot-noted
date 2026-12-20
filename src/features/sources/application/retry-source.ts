import { z } from "zod";
import type { SourceRepository } from "./upload-source";

// Implemented by the infrastructure layer with elevated rights, faked in tests. Throws when the
// database fails.
export type RetryStore = {
  // Puts a failed source back to "processing" and forgets its failure reason. Reports whether it
  // did, so two quick clicks start only one run.
  restartProcessing(sourceId: string): Promise<boolean>;
};

export type RetrySourceContext = {
  ownerId: string;
  sources: Pick<SourceRepository, "findOwned">;
  retry: RetryStore;
};

export type RetrySourceResult =
  | { status: "restarted" }
  | { status: "not-found" }
  | { status: "not-failed" }
  | { status: "unavailable" };

const idSchema = z.uuid();

// Only prepares the new run. The caller starts the processing afterwards, off the request.
export async function retrySource(
  sourceId: string,
  ctx: RetrySourceContext,
): Promise<RetrySourceResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "not-found" };

  try {
    const source = await ctx.sources.findOwned(sourceId, ctx.ownerId);
    if (!source) return { status: "not-found" };
    if (source.status !== "failed") return { status: "not-failed" };

    const restarted = await ctx.retry.restartProcessing(source.id);
    return restarted ? { status: "restarted" } : { status: "not-failed" };
  } catch {
    return { status: "unavailable" };
  }
}
