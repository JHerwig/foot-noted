import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { uploadPdfAsSource } from "@/test-support/sources";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { processSource } from "../application/process-source";
import { createPdfExtractor } from "./pdf-extractor";
import { createSupabaseProcessingStore } from "./supabase-processing-store";
import { createSupabaseSourceDownloader } from "./supabase-source-downloader";
import { createSupabaseSourceRepository } from "./supabase-source-repository";

afterAll(async () => {
  await deleteCreatedUsers();
});

const MEGABYTE = 1024 * 1024;
const admin = adminClient();

async function process(ownerId: string, sourceId: string) {
  return processSource(sourceId, {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    files: createSupabaseSourceDownloader(admin),
    store: createSupabaseProcessingStore(admin),
    extractor: createPdfExtractor({
      workerPath: join(__dirname, "extract-worker.ts"),
      maxPages: 10,
      timeoutMs: 20_000,
      maxRssBytes: 512 * MEGABYTE,
    }),
  });
}

async function unreadablePagesOf(sourceId: string) {
  const { data } = await admin
    .from("sources")
    .select("status, failure_reason, unreadable_pages")
    .eq("id", sourceId)
    .single();
  return data;
}

describe("sources with pages that have no text", () => {
  it("accepts a mixed PDF and records the pages that cannot be read", async () => {
    const user = await createTestUser();
    const sourceId = await uploadPdfAsSource(user.id, makePdf(["Eins", "", "Drei", " ", "Fünf"]));

    expect(await process(user.id, sourceId)).toEqual({ status: "ready" });

    expect(await unreadablePagesOf(sourceId)).toMatchObject({
      status: "ready",
      unreadable_pages: [2, 4],
    });
  });

  it("records no pages for a PDF that is readable throughout", async () => {
    const user = await createTestUser();
    const sourceId = await uploadPdfAsSource(user.id, makePdf(["Eins", "Zwei"]));

    await process(user.id, sourceId);

    expect(await unreadablePagesOf(sourceId)).toMatchObject({ unreadable_pages: [] });
  });

  it("fails a PDF that is encrypted with a reason the list can explain", async () => {
    const user = await createTestUser();
    const sourceId = await uploadPdfAsSource(
      user.id,
      makePdf(["Geheim"], { passwordProtected: true }),
    );

    expect(await process(user.id, sourceId)).toEqual({ status: "failed", reason: "encrypted" });

    expect(await unreadablePagesOf(sourceId)).toMatchObject({
      status: "failed",
      failure_reason: "encrypted",
    });
  });

  it("fails a file that is not a readable PDF as corrupt", async () => {
    const user = await createTestUser();
    const truncated = makePdf(["Text"]).slice(0, 60);
    const sourceId = await uploadPdfAsSource(user.id, truncated);

    expect(await process(user.id, sourceId)).toEqual({ status: "failed", reason: "corrupt" });
  });
});
