import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
} from "@/test-support/supabase";
import { processSource } from "../application/process-source";
import { completeUpload, startUpload } from "../application/upload-source";
import { createPdfExtractor } from "./pdf-extractor";
import { createSupabaseProcessingStore } from "./supabase-processing-store";
import { createSupabaseSourceDownloader } from "./supabase-source-downloader";
import { createSupabaseSourceRepository } from "./supabase-source-repository";
import { createSupabaseSourceStorage } from "./supabase-source-storage";

afterAll(async () => {
  await deleteCreatedUsers();
});

const MEGABYTE = 1024 * 1024;
const admin = adminClient();
const sources = createSupabaseSourceRepository(admin);
const storage = createSupabaseSourceStorage(admin);
const extractor = createPdfExtractor({
  workerPath: join(__dirname, "extract-worker.ts"),
  maxPages: 5,
  timeoutMs: 20_000,
  maxRssBytes: 512 * MEGABYTE,
});

async function uploadedSource(pdf: Uint8Array) {
  const user = await createTestUser();
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const ctx = {
    ownerId: user.id,
    sources,
    storage,
    limits: { maxFileBytes: MEGABYTE, maxUserStorageBytes: 10 * MEGABYTE },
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
  return { user, sourceId: started.sourceId };
}

function processingContext(ownerId: string) {
  return {
    ownerId,
    sources,
    files: createSupabaseSourceDownloader(admin),
    extractor,
    store: createSupabaseProcessingStore(admin),
  };
}

async function readSource(sourceId: string) {
  const { data } = await admin
    .from("sources")
    .select("status, failure_reason, page_count, original_date, original_date_origin")
    .eq("id", sourceId)
    .single();
  return data;
}

describe("processing sources against a real Supabase", () => {
  it("stores the pages and the creation date of a PDF and marks it ready", async () => {
    const { user, sourceId } = await uploadedSource(
      makePdf(["Erste Seite", "", "Dritte Seite"], { xmpCreateDate: "2023-05-06T07:08:09Z" }),
    );

    expect(await processSource(sourceId, processingContext(user.id))).toEqual({ status: "ready" });

    expect(await readSource(sourceId)).toMatchObject({
      status: "ready",
      failure_reason: null,
      page_count: 3,
      original_date_origin: "xmp",
    });
    const { data: pages } = await admin
      .from("source_pages")
      .select("page_number, text")
      .eq("source_id", sourceId)
      .order("page_number");
    expect(pages).toEqual([
      { page_number: 1, text: "Erste Seite" },
      { page_number: 2, text: "" },
      { page_number: 3, text: "Dritte Seite" },
    ]);
  });

  it("marks a PDF without text as failed because it is a scan", async () => {
    const { user, sourceId } = await uploadedSource(makePdf(["", ""]));

    expect(await processSource(sourceId, processingContext(user.id))).toEqual({
      status: "failed",
      reason: "scanned-no-ocr",
    });
    expect(await readSource(sourceId)).toMatchObject({
      status: "failed",
      failure_reason: "scanned-no-ocr",
    });
  });

  it("marks a PDF with too many pages as failed", async () => {
    const pdf = makePdf(Array.from({ length: 6 }, (_, index) => `Seite ${index}`));
    const { user, sourceId } = await uploadedSource(pdf);

    await processSource(sourceId, processingContext(user.id));

    expect(await readSource(sourceId)).toMatchObject({
      status: "failed",
      failure_reason: "too-many-pages",
    });
  });

  it("does not process the source of somebody else", async () => {
    const { sourceId } = await uploadedSource(makePdf(["Geheim"]));
    const stranger = await createTestUser();

    expect(await processSource(sourceId, processingContext(stranger.id))).toEqual({
      status: "not-found",
    });
    expect(await readSource(sourceId)).toMatchObject({ status: "processing" });
  });

  it("processes a source only once", async () => {
    const { user, sourceId } = await uploadedSource(makePdf(["Einmal"]));
    const ctx = processingContext(user.id);

    await processSource(sourceId, ctx);

    expect(await processSource(sourceId, ctx)).toEqual({ status: "skipped" });
    const { count } = await admin
      .from("source_pages")
      .select("*", { count: "exact", head: true })
      .eq("source_id", sourceId);
    expect(count).toBe(1);
  });

  it("lets users read the pages of their own sources and nobody else's", async () => {
    const { user, sourceId } = await uploadedSource(makePdf(["Privat"]));
    await processSource(sourceId, processingContext(user.id));
    const stranger = await createTestUser();

    const own = await (await signedInClient(user)).from("source_pages").select("text");
    const foreign = await (await signedInClient(stranger)).from("source_pages").select("text");

    expect(own.data).toEqual([{ text: "Privat" }]);
    expect(foreign.data).toEqual([]);
  });

  it("does not let users write pages or call the saving function", async () => {
    const { user, sourceId } = await uploadedSource(makePdf(["Text"]));
    const client = await signedInClient(user);

    const insert = await client
      .from("source_pages")
      .insert({ source_id: sourceId, page_number: 9, text: "x" });
    const rpc = await client.rpc("save_extracted_source", {
      p_source_id: sourceId,
      p_page_count: 1,
      p_pages: [],
      p_original_date: null,
      p_original_date_origin: null,
    });

    expect(insert.error).not.toBeNull();
    expect(rpc.error).not.toBeNull();
  });
});
