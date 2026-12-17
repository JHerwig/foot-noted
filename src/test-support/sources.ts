import { completeUpload, startUpload } from "@/features/sources/application/upload-source";
import { createSupabaseSourceRepository } from "@/features/sources/infrastructure/supabase-source-repository";
import { createSupabaseSourceStorage } from "@/features/sources/infrastructure/supabase-source-storage";
import { adminClient } from "./supabase";

const MEGABYTE = 1024 * 1024;
const MAX_USER_STORAGE_BYTES = 10 * MEGABYTE;

// Takes a PDF through the real upload flow for a new notebook of `ownerId`, so that the source is
// in "processing" with its file in the bucket.
export async function uploadPdfAsSource(ownerId: string, pdf: Uint8Array) {
  const admin = adminClient();
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: ownerId })
    .select("id")
    .single();
  if (error) throw error;

  const ctx = {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    storage: createSupabaseSourceStorage(admin),
    limits: { maxFileBytes: MEGABYTE, maxUserStorageBytes: MAX_USER_STORAGE_BYTES },
  };
  const started = await startUpload(
    { notebookId: data.id as string, fileName: "Skript.pdf", sizeBytes: pdf.length },
    ctx,
  );
  if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
  await fetch(started.uploadUrl, {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: Buffer.from(pdf),
  });
  await completeUpload(started.sourceId, ctx);
  return started.sourceId;
}
