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

const QUOTA_BYTES = 1000;
const LIMITS: UploadLimits = { maxFileBytes: 2000, maxUserStorageBytes: QUOTA_BYTES };
const sources = createSupabaseSourceRepository(adminClient());
const storage = createSupabaseSourceStorage(adminClient());

async function addNotebook(ownerId: string): Promise<string> {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Test", owner_id: ownerId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function userWithNotebook() {
  const user = await createTestUser();
  return { user, notebookId: await addNotebook(user.id) };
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

  it("counts the storage of all notebooks of a user and stops at the exact quota", async () => {
    const { user, notebookId } = await userWithNotebook();
    const secondNotebookId = await addNotebook(user.id);
    const ctx = context(user.id);

    const first = await startUpload({ notebookId, fileName: "a.pdf", sizeBytes: 600 }, ctx);
    const second = await startUpload(
      { notebookId: secondNotebookId, fileName: "b.pdf", sizeBytes: 400 },
      ctx,
    );
    const tooMuch = await startUpload({ notebookId, fileName: "c.pdf", sizeBytes: 1 }, ctx);

    expect(first.status).toBe("ready-to-upload");
    expect(second.status).toBe("ready-to-upload");
    expect(tooMuch).toEqual({
      status: "quota-exceeded",
      usedBytes: QUOTA_BYTES,
      maxBytes: QUOTA_BYTES,
      missingBytes: 1,
    });
  });

  it("accepts any number of small files as long as the sum fits", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);

    for (let index = 0; index < 25; index += 1) {
      const result = await startUpload({ notebookId, fileName: `${index}.pdf`, sizeBytes: 4 }, ctx);
      expect(result.status).toBe("ready-to-upload");
    }
  });

  it("lets only as many parallel uploads through as fit into the quota", async () => {
    const { user, notebookId } = await userWithNotebook();
    const secondNotebookId = await addNotebook(user.id);
    const ctx = context(user.id);

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        startUpload(
          {
            notebookId: index % 2 === 0 ? notebookId : secondNotebookId,
            fileName: `${index}.pdf`,
            sizeBytes: 300,
          },
          ctx,
        ),
      ),
    );

    expect(results.filter((result) => result.status === "ready-to-upload")).toHaveLength(3);
    expect(results.filter((result) => result.status === "quota-exceeded")).toHaveLength(5);
  });

  it("does not let the storage of another user count", async () => {
    const full = await userWithNotebook();
    const other = await userWithNotebook();

    await startUpload(
      { notebookId: full.notebookId, fileName: "big.pdf", sizeBytes: QUOTA_BYTES },
      context(full.user.id),
    );
    const result = await startUpload(
      { notebookId: other.notebookId, fileName: "mine.pdf", sizeBytes: QUOTA_BYTES },
      context(other.user.id),
    );

    expect(result.status).toBe("ready-to-upload");
  });

  it("gives the space back when an upload fails", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);
    const started = await startUpload(
      { notebookId, fileName: "gone.pdf", sizeBytes: QUOTA_BYTES },
      ctx,
    );
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);

    expect((await completeUpload(started.sourceId, ctx)).status).toBe("rejected");

    expect(await sources.usedBytes(user.id)).toBe(0);
    expect(
      (await startUpload({ notebookId, fileName: "again.pdf", sizeBytes: QUOTA_BYTES }, ctx))
        .status,
    ).toBe("ready-to-upload");
  });

  it("discards a file whose real size differs from the announced one", async () => {
    const { user, notebookId } = await userWithNotebook();
    const ctx = context(user.id);
    const started = await startUpload({ notebookId, fileName: "liar.pdf", sizeBytes: 10 }, ctx);
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    expect((await upload(started.uploadUrl, pdfBytes())).ok).toBe(true);

    expect(await completeUpload(started.sourceId, ctx)).toEqual({
      status: "rejected",
      reason: "size-mismatch",
    });
    expect(await sources.usedBytes(user.id)).toBe(0);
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
