import type { SourceRepository, UploadLimits } from "./upload-source";

export type StorageUsageResult =
  { status: "ok"; usedBytes: number; maxBytes: number } | { status: "unavailable" };

export async function getStorageUsage(
  ownerId: string,
  deps: { sources: Pick<SourceRepository, "usedBytes">; limits: UploadLimits },
): Promise<StorageUsageResult> {
  try {
    const usedBytes = await deps.sources.usedBytes(ownerId);
    return { status: "ok", usedBytes, maxBytes: deps.limits.maxUserStorageBytes };
  } catch {
    return { status: "unavailable" };
  }
}
