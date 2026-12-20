import { afterAll, describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { deleteSource } from "../application/delete-source";
import { listNotebookFiles, removeFiles } from "../application/notebook-files";
import { indexSource } from "../application/index-source";
import { completeUpload, startUpload } from "../application/upload-source";
import { createSupabaseIndexStore } from "./supabase-index-store";
import { createSupabaseFileRemover, createSupabaseNotebookFiles } from "./supabase-notebook-files";
import { createSupabaseSourceRepository } from "./supabase-source-repository";
import { createSupabaseSourceStorage } from "./supabase-source-storage";

afterAll(async () => {
  await deleteCreatedUsers();
});

const MEGABYTE = 1024 * 1024;
const admin = adminClient();
const sources = createSupabaseSourceRepository(admin);
const storage = createSupabaseSourceStorage(admin);

async function notebookOf(ownerId: string) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: ownerId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function uploadedSource(ownerId: string, notebookId: string) {
  const pdf = makePdf(["Text"]);
  const ctx = {
    ownerId,
    sources,
    storage,
    limits: { maxFileBytes: MEGABYTE, maxUserStorageBytes: 10 * MEGABYTE },
  };
  const started = await startUpload({ notebookId, fileName: "a.pdf", sizeBytes: pdf.length }, ctx);
  if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
  await fetch(started.uploadUrl, {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: Buffer.from(pdf),
  });
  await completeUpload(started.sourceId, ctx);
  const record = await sources.findOwned(started.sourceId, ownerId);
  if (!record) throw new Error("source missing");
  return record;
}

async function fileExists(path: string) {
  return (await storage.inspect(path)) !== null;
}

describe("deleting sources against a real Supabase", () => {
  it("removes the file, the text and the index with the source", async () => {
    const user = await createTestUser();
    const record = await uploadedSource(user.id, await notebookOf(user.id));
    await admin
      .from("source_pages")
      .insert({ source_id: record.id, page_number: 1, text: "Text." });
    await indexSource(record.id, { index: createSupabaseIndexStore(admin) });
    expect(await fileExists(record.storagePath)).toBe(true);

    expect(await deleteSource(record.id, { ownerId: user.id, sources, storage })).toEqual({
      status: "deleted",
    });

    expect(await fileExists(record.storagePath)).toBe(false);
    expect(await sources.findOwned(record.id, user.id)).toBeNull();
    for (const table of ["source_pages", "source_chunks"]) {
      const { count } = await admin
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("source_id", record.id);
      expect(count).toBe(0);
    }
  });

  it("does not delete the source or the file of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const record = await uploadedSource(owner.id, await notebookOf(owner.id));

    expect(await deleteSource(record.id, { ownerId: stranger.id, sources, storage })).toEqual({
      status: "not-found",
    });

    expect(await sources.findOwned(record.id, owner.id)).not.toBeNull();
    expect(await fileExists(record.storagePath)).toBe(true);
    await deleteSource(record.id, { ownerId: owner.id, sources, storage });
  });

  it("lists and removes the files of a deleted notebook", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user.id);
    const first = await uploadedSource(user.id, notebookId);
    const second = await uploadedSource(user.id, notebookId);

    const listed = await listNotebookFiles(notebookId, {
      ownerId: user.id,
      files: createSupabaseNotebookFiles(admin),
    });
    expect(listed.status).toBe("ok");
    if (listed.status !== "ok") return;
    expect(listed.paths.sort()).toEqual([first.storagePath, second.storagePath].sort());

    await admin.from("notebooks").delete().eq("id", notebookId);
    expect(await removeFiles(listed.paths, createSupabaseFileRemover(admin))).toBe("removed");

    expect(await fileExists(first.storagePath)).toBe(false);
    expect(await fileExists(second.storagePath)).toBe(false);
  });

  it("lists no files of the notebook of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner.id);
    const record = await uploadedSource(owner.id, notebookId);

    const listed = await listNotebookFiles(notebookId, {
      ownerId: stranger.id,
      files: createSupabaseNotebookFiles(admin),
    });

    expect(listed).toEqual({ status: "ok", paths: [] });
    await storage.remove(record.storagePath);
  });
});
