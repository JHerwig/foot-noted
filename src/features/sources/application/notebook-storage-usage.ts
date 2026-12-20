import { notebookStorageShare } from "../domain/notebook-storage-share";
import type { SourceSizesResult } from "./source-sizes";
import type { StorageUsageResult } from "./storage-usage";

// Combines the storage of the whole user with the sizes of the open notebook. The upload itself is
// still checked against the storage of the whole user.
export function notebookStorageUsage(
  total: StorageUsageResult,
  sizes: SourceSizesResult,
): StorageUsageResult {
  if (total.status !== "ok" || sizes.status !== "ok") return { status: "unavailable" };

  const notebookBytes = Object.values(sizes.bytesBySourceId).reduce((sum, bytes) => sum + bytes, 0);
  const share = notebookStorageShare({
    totalUsedBytes: total.usedBytes,
    notebookBytes,
    quotaBytes: total.maxBytes,
  });
  return { status: "ok", ...share };
}
