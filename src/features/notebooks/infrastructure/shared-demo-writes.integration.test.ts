import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createSupabaseHistoryWriter } from "@/features/chat/infrastructure/supabase-chat-history";
import { deleteSource } from "@/features/sources/application/delete-source";
import { retrySource } from "@/features/sources/application/retry-source";
import { completeUpload, startUpload } from "@/features/sources/application/upload-source";
import { createSupabaseRetryStore } from "@/features/sources/infrastructure/supabase-retry-store";
import { createSupabaseSourceRepository } from "@/features/sources/infrastructure/supabase-source-repository";
import { createSupabaseSourceStorage } from "@/features/sources/infrastructure/supabase-source-storage";
import { makePdf } from "@/test-support/pdf";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import { actingOwnerForNotebook, actingOwnerForSource } from "../application/acting-owner";
import { createSupabaseNotebookOwnerLookup } from "./supabase-notebook-owner";

afterAll(deleteCreatedUsers);

const MEGABYTE = 1024 * 1024;
const admin = adminClient();
const owners = createSupabaseNotebookOwnerLookup(admin);
const sources = createSupabaseSourceRepository(admin);
const storage = createSupabaseSourceStorage(admin);

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

type Actor = Pick<TestUser, "id"> & { role: "admin" | "user" };
const asActor = (user: TestUser, role: "admin" | "user"): Actor => ({ id: user.id, role });

async function seedNotebook(owner: TestUser, demoKind: "shared" | "copy" | null) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Demo", owner_id: owner.id, demo_kind: demoKind })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function seedSource(owner: TestUser, notebookId: string, status: "ready" | "failed") {
  const path = `${owner.id}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const upload = await admin.storage
    .from("sources")
    .upload(path, Buffer.from(makePdf(["Text"])), { contentType: "application/pdf" });
  if (upload.error) throw upload.error;
  const { data, error } = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name: "a.pdf",
      storage_path: path,
      size_bytes: 400,
      status,
      page_count: 1,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id as string, path };
}

// What the actions do: first whose notebook this is, then the use case with that owner.
async function uploadContext(actor: Actor, notebookId: string) {
  const ownerId = await actingOwnerForNotebook(actor, notebookId, { owners });
  return {
    ownerId,
    sources,
    storage,
    limits: { maxFileBytes: MEGABYTE, maxUserStorageBytes: 10 * MEGABYTE },
  };
}

async function usedBytes(userId: string) {
  const { data, error } = await admin.rpc("storage_used_bytes", { p_owner_id: userId });
  if (error) throw error;
  return Number(data);
}

describe("working in the shared demo of another admin", () => {
  it("lets an admin upload a PDF, and the file counts for the owner of the demo", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebookId = await seedNotebook(owner, "shared");
    const pdf = makePdf(["Text"]);
    const ctx = await uploadContext(asActor(other, "admin"), notebookId);

    const started = await startUpload(
      { notebookId, fileName: "a.pdf", sizeBytes: pdf.length },
      ctx,
    );
    if (started.status !== "ready-to-upload") throw new Error(`unexpected ${started.status}`);
    await fetch(started.uploadUrl, {
      method: "PUT",
      headers: { "content-type": "application/pdf" },
      body: Buffer.from(pdf),
    });
    const completed = await completeUpload(started.sourceId, {
      ...ctx,
      ownerId: await actingOwnerForSource(asActor(other, "admin"), started.sourceId, { owners }),
    });

    expect(completed).toEqual({ status: "processing" });
    expect(await usedBytes(owner.id)).toBe(pdf.length);
    expect(await usedBytes(other.id)).toBe(0);
  });

  it("lets an admin delete a source and start a failed one again", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebookId = await seedNotebook(owner, "shared");
    const failed = await seedSource(owner, notebookId, "failed");
    const ready = await seedSource(owner, notebookId, "ready");
    const actor = asActor(other, "admin");

    const retried = await retrySource(failed.id, {
      ownerId: await actingOwnerForSource(actor, failed.id, { owners }),
      sources,
      retry: createSupabaseRetryStore(admin),
    });
    const deleted = await deleteSource(ready.id, {
      ownerId: await actingOwnerForSource(actor, ready.id, { owners }),
      sources,
      storage,
    });

    expect(retried).toEqual({ status: "restarted" });
    expect(deleted).toEqual({ status: "deleted" });
  });

  it("lets an admin keep and clear the history of the demo", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebookId = await seedNotebook(owner, "shared");
    const writer = createSupabaseHistoryWriter(admin);
    const ownerId = await actingOwnerForNotebook(asActor(other, "admin"), notebookId, { owners });

    await writer.append(notebookId, ownerId, "Frage?", {
      status: "no-answer",
      reason: "no-passage",
      understood: "Frage",
      rewritten: false,
      sources: [],
    });
    const stored = await admin.from("chat_exchanges").select("id").eq("notebook_id", notebookId);
    await writer.clear(notebookId, ownerId);
    const cleared = await admin.from("chat_exchanges").select("id").eq("notebook_id", notebookId);

    expect(stored.data).toHaveLength(1);
    expect(cleared.data).toEqual([]);
  });
});

describe("what stays closed", () => {
  it("refuses an ordinary user in the shared demo", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const notebookId = await seedNotebook(owner, "shared");
    const source = await seedSource(owner, notebookId, "ready");
    const actor = asActor(user, "user");

    const started = await startUpload(
      { notebookId, fileName: "a.pdf", sizeBytes: 100 },
      await uploadContext(actor, notebookId),
    );
    const deleted = await deleteSource(source.id, {
      ownerId: await actingOwnerForSource(actor, source.id, { owners }),
      sources,
      storage,
    });
    const writer = createSupabaseHistoryWriter(admin);
    await expect(
      writer.clear(notebookId, await actingOwnerForNotebook(actor, notebookId, { owners })),
    ).rejects.toThrow("does not belong");

    expect(started).toEqual({ status: "notebook-not-found" });
    expect(deleted).toEqual({ status: "not-found" });
    expect(await sources.findOwned(source.id, owner.id)).not.toBeNull();
  });

  it.each([
    ["a private notebook of another admin", null],
    ["the copy of a user", "copy"],
  ] as const)("refuses an admin in %s", async (_name, demoKind) => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebookId = await seedNotebook(owner, demoKind);
    const source = await seedSource(owner, notebookId, "ready");
    const actor = asActor(other, "admin");

    const started = await startUpload(
      { notebookId, fileName: "a.pdf", sizeBytes: 100 },
      await uploadContext(actor, notebookId),
    );
    const deleted = await deleteSource(source.id, {
      ownerId: await actingOwnerForSource(actor, source.id, { owners }),
      sources,
      storage,
    });

    expect(started).toEqual({ status: "notebook-not-found" });
    expect(deleted).toEqual({ status: "not-found" });
    expect(await sources.findOwned(source.id, owner.id)).not.toBeNull();
  });
});
