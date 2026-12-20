import { indexSource, type IndexStore } from "./index-source";
import {
  processSource,
  type ProcessSourceContext,
  type ProcessSourceResult,
} from "./process-source";

// What happens after an upload: extract the text, and index it once the source is ready.
export async function processAndIndexSource(
  sourceId: string,
  ctx: ProcessSourceContext & { index: IndexStore },
): Promise<ProcessSourceResult> {
  const result = await processSource(sourceId, ctx);
  if (result.status === "ready") await indexSource(sourceId, { index: ctx.index });
  return result;
}
