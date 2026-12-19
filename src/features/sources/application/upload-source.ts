import { z } from "zod";
import { checkFileSize, displayNameFor, hasPdfSignature } from "../domain/source-file";
import { quotaShortfallBytes } from "../domain/storage-quota";

export type SourceStatus = "uploading" | "processing" | "ready" | "failed";

export type SourceRecord = {
  id: string;
  notebookId: string;
  name: string;
  status: SourceStatus;
  sizeBytes: number;
  storagePath: string;
};

export type UploadLimits = { maxFileBytes: number; maxUserStorageBytes: number };

export type CreateSourceOutcome =
  | { status: "created"; id: string; storagePath: string }
  | { status: "quota-exceeded" }
  | { status: "notebook-not-found" };

// Implemented by the infrastructure layer with elevated rights, faked in tests. Ownership and the
// storage quota are enforced by the database, not only here. Creating a source reserves its
// announced size; removing it frees the space. Throws when the database fails.
export type SourceRepository = {
  createWithinQuota(
    input: { ownerId: string; notebookId: string; name: string; sizeBytes: number },
    maxBytes: number,
  ): Promise<CreateSourceOutcome>;
  // Bytes the user's sources occupy across all notebooks, including uploads in progress.
  usedBytes(ownerId: string): Promise<number>;
  findOwned(sourceId: string, ownerId: string): Promise<SourceRecord | null>;
  markProcessing(sourceId: string): Promise<void>;
  remove(sourceId: string): Promise<void>;
};

export type StoredObject = { sizeBytes: number; head: Uint8Array };

// Implemented by the infrastructure layer (private bucket), faked in tests. Throws on failure.
export type SourceStorage = {
  createSignedUpload(path: string): Promise<{ uploadUrl: string }>;
  // The real size and the first bytes of what was uploaded, or null if nothing is there.
  inspect(path: string): Promise<StoredObject | null>;
  remove(path: string): Promise<void>;
};

type UploadContext = {
  ownerId: string;
  sources: SourceRepository;
  storage: SourceStorage;
  limits: UploadLimits;
};

export type StartUploadResult =
  | { status: "ready-to-upload"; sourceId: string; uploadUrl: string }
  | { status: "invalid-file"; reason: "empty" | "too-large" }
  | { status: "quota-exceeded"; usedBytes: number; maxBytes: number; missingBytes: number }
  | { status: "notebook-not-found" }
  | { status: "unavailable" };

export type CompleteUploadResult =
  | { status: "processing" }
  | { status: "rejected"; reason: "not-a-pdf" | "too-large" | "missing" | "size-mismatch" }
  | { status: "not-found" }
  | { status: "unavailable" };

const idSchema = z.uuid();

export async function startUpload(
  input: { notebookId: string; fileName: string; sizeBytes: number },
  ctx: UploadContext,
): Promise<StartUploadResult> {
  if (!idSchema.safeParse(input.notebookId).success) return { status: "notebook-not-found" };

  const size = checkFileSize(input.sizeBytes, ctx.limits.maxFileBytes);
  if (!size.ok) return { status: "invalid-file", reason: size.reason };

  let created: CreateSourceOutcome;
  try {
    created = await ctx.sources.createWithinQuota(
      {
        ownerId: ctx.ownerId,
        notebookId: input.notebookId,
        name: displayNameFor(input.fileName),
        sizeBytes: input.sizeBytes,
      },
      ctx.limits.maxUserStorageBytes,
    );
  } catch {
    return { status: "unavailable" };
  }
  if (created.status === "quota-exceeded") return quotaExceeded(input.sizeBytes, ctx);
  if (created.status === "notebook-not-found") return created;

  try {
    const { uploadUrl } = await ctx.storage.createSignedUpload(created.storagePath);
    return { status: "ready-to-upload", sourceId: created.id, uploadUrl };
  } catch {
    // No upload can follow, so the source would stay in "uploading" forever.
    await ctx.sources.remove(created.id).catch(() => undefined);
    return { status: "unavailable" };
  }
}

async function quotaExceeded(sizeBytes: number, ctx: UploadContext): Promise<StartUploadResult> {
  const maxBytes = ctx.limits.maxUserStorageBytes;
  try {
    const usedBytes = await ctx.sources.usedBytes(ctx.ownerId);
    return {
      status: "quota-exceeded",
      usedBytes,
      maxBytes,
      missingBytes: quotaShortfallBytes(usedBytes, sizeBytes, maxBytes),
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function completeUpload(
  sourceId: string,
  ctx: UploadContext,
): Promise<CompleteUploadResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "not-found" };

  try {
    const source = await ctx.sources.findOwned(sourceId, ctx.ownerId);
    if (!source) return { status: "not-found" };
    if (source.status !== "uploading") return { status: "processing" };

    const stored = await ctx.storage.inspect(source.storagePath);
    const rejection = rejectionFor(stored, ctx.limits, source.sizeBytes);
    if (rejection) {
      await ctx.storage.remove(source.storagePath);
      await ctx.sources.remove(source.id);
      return { status: "rejected", reason: rejection };
    }

    await ctx.sources.markProcessing(source.id);
    return { status: "processing" };
  } catch {
    return { status: "unavailable" };
  }
}

// Checked against what actually arrived: the announced size and type come from the client. The
// quota was reserved for the announced size, so a different real size must not stay.
function rejectionFor(
  stored: StoredObject | null,
  limits: UploadLimits,
  announcedBytes: number,
): "not-a-pdf" | "too-large" | "missing" | "size-mismatch" | null {
  if (!stored) return "missing";
  if (stored.sizeBytes > limits.maxFileBytes) return "too-large";
  if (!hasPdfSignature(stored.head)) return "not-a-pdf";
  if (stored.sizeBytes !== announcedBytes) return "size-mismatch";
  return null;
}
