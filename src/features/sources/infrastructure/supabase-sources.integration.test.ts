import { afterAll, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
} from "@/test-support/supabase";
import { completeUpload, startUpload, type UploadLimits } from "../application/upload-source";
import { createSupabaseSourceRepository } from "./supabase-source-repository";
import { createSupabaseSourceStorage } from "./supabase-source-storage";

afterAll(async () => {
  // Deleting the users removes their notebooks and sources; the files are removed by each test.
  await deleteCreatedUsers();
});

const LIMITS: UploadLimits = { maxFileBytes: 2000, maxSourcesPerNotebook: 2 };
const sources = createSupabaseSourceRepository(adminClient());
const storage = createSupabaseSourceStorage(adminClient());

async function userWithNotebook() {
  const user = await createTestUser();
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return { user, notebookId: data.id as string };
}

function context(ownerId: string) {
  return { ownerId, sources, storage, limits: LIMITS };
}

async function upload(uploadUrl: string, body: BodyInit, type = "application/pdf") {
  return fetch(uploadUrl, { method: "PUT", headers: { "content-type": type }, body });
}

const pdfBytes = () => new TextEncoder().encode("%PDF-1.7\n".padEnd(500, "x"));

describe("uploading sources against a real Supabase", () => {
  it("takes a PDF from request to processing", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);

    const started = await startUpload({ notebookId, fileName: "Vertrag.pdf", sizeBytes: 500 }, ctx);
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    expect((await upload(started.uploadUrl, pdfBytes())).ok).toBe(true);
    const completed = await completeUpload(started.sourceId, ctx);

    expect(completed).toEqual({ status: "processing" });
    const { data } = await adminClient()
      .from("sources")
      .select("name, status, storage_path")
      .eq("id", started.sourceId)
      .single();
    expect(data).toMatchObject({ name: "Vertrag.pdf", status: "processing" });
    expect(data?.storage_path).toBe(`${user.id}/${notebookId}/${started.sourceId}.pdf`);
    if (data) await storage.remove(data.storage_path);
  });

  it("rejects an upload that is not a PDF and leaves nothing behind", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);
    const started = await startUpload({ notebookId, fileName: "fake.pdf", sizeBytes: 100 }, ctx);
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    await upload(started.uploadUrl, new TextEncoder().encode("<html>not a pdf</html>"));

    expect(await completeUpload(started.sourceId, ctx)).toEqual({
      status: "rejected",
      reason: "not-a-pdf",
    });

    const { data } = await adminClient().from("sources").select("id").eq("id", started.sourceId);
    expect(data).toEqual([]);
    expect(await storage.inspect(`${user.id}/${notebookId}/${started.sourceId}.pdf`)).toBeNull();
  });

  it("rejects an upload that is larger than announced", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);
    const started = await startUpload({ notebookId, fileName: "big.pdf", sizeBytes: 100 }, ctx);
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    await upload(
      started.uploadUrl,
      new TextEncoder().encode("%PDF-".padEnd(LIMITS.maxFileBytes + 1, "x")),
    );

    expect(await completeUpload(started.sourceId, ctx)).toEqual({
      status: "rejected",
      reason: "too-large",
    });
  });

  it("rejects completing when nothing was uploaded", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);
    const started = await startUpload({ notebookId, fileName: "none.pdf", sizeBytes: 100 }, ctx);
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);

    expect(await completeUpload(started.sourceId, ctx)).toEqual({
      status: "rejected",
      reason: "missing",
    });
  });

  it("stops at the source limit of the notebook", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);

    for (let index = 0; index < LIMITS.maxSourcesPerNotebook; index += 1) {
      const result = await startUpload(
        { notebookId, fileName: `${index}.pdf`, sizeBytes: 10 },
        ctx,
      );
      expect(result.status).toBe("ready-to-upload");
    }

    expect(
      await startUpload({ notebookId, fileName: "one-too-many.pdf", sizeBytes: 10 }, ctx),
    ).toEqual({
      status: "limit-reached",
      max: 2,
    });
  });

  it("lets at most the limit through when uploads are started at the same time", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);

    const results = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        startUpload({ notebookId, fileName: `${index}.pdf`, sizeBytes: 10 }, ctx),
      ),
    );

    expect(results.filter((result) => result.status === "ready-to-upload")).toHaveLength(2);
  });

  it("does not let a user fill or finish the sources of someone else's notebook", async () => {
    const owner = await userWithNotebook();
    const stranger = await createTestUser();
    const strangerCtx = context(stranger.id);
    const started = await startUpload(
      { notebookId: owner.notebookId, fileName: "own.pdf", sizeBytes: 10 },
      context(owner.user.id),
    );
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);

    expect(
      await startUpload(
        { notebookId: owner.notebookId, fileName: "x.pdf", sizeBytes: 10 },
        strangerCtx,
      ),
    ).toEqual({ status: "notebook-not-found" });
    expect(await completeUpload(started.sourceId, strangerCtx)).toEqual({ status: "not-found" });
  });

  it("keeps the Data API closed for writing and for other users' sources", async () => {
    const owner = await userWithNotebook();
    const started = await startUpload(
      { notebookId: owner.notebookId, fileName: "own.pdf", sizeBytes: 10 },
      context(owner.user.id),
    );
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    const ownerClient = await signedInClient(owner.user);
    const strangerClient = await signedInClient(await createTestUser());

    const own = await ownerClient.from("sources").select("id").eq("id", started.sourceId);
    const foreign = await strangerClient.from("sources").select("id").eq("id", started.sourceId);
    const write = await ownerClient
      .from("sources")
      .update({ status: "ready" })
      .eq("id", started.sourceId);

    expect(own.data).toHaveLength(1);
    expect(foreign.data).toEqual([]);
    expect(write.error).not.toBeNull();
  });
});
