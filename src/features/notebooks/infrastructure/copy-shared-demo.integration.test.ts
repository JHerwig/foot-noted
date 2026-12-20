import { afterAll, afterEach, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
  type TestUser,
} from "@/test-support/supabase";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const PAGE_TEXT = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const MAX_BYTES = 1000;
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "P0002";
const QUOTA_EXCEEDED = "P0001";
const DUPLICATE_KEY = "23505";

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

type CopyResult = { notebookId: string; files: { from: string; to: string }[] };

async function insertSource(
  notebookId: string,
  ownerId: string,
  status: "ready" | "failed" | "processing",
  sizeBytes: number,
) {
  const { data, error } = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name: `${status}.pdf`,
      storage_path: `${ownerId}/${notebookId}/${crypto.randomUUID()}.pdf`,
      size_bytes: sizeBytes,
      status,
      page_count: 1,
      unreadable_pages: [2],
      language: "german",
    })
    .select("id, storage_path")
    .single();
  if (error) throw error;
  return { id: data.id as string, path: data.storage_path as string };
}

// A shared demo of an admin with one ready source (page, chunk), two sources that are not ready and
// one stored answer that cites the ready source.
async function seedSharedDemo(owner: TestUser, sizeBytes = 100) {
  const notebook = await admin
    .from("notebooks")
    .insert({ name: "Demo", owner_id: owner.id, demo_kind: "shared" })
    .select("id")
    .single();
  if (notebook.error) throw notebook.error;
  const notebookId = notebook.data.id as string;

  const ready = await insertSource(notebookId, owner.id, "ready", sizeBytes);
  await insertSource(notebookId, owner.id, "failed", 10);
  await insertSource(notebookId, owner.id, "processing", 10);
  const page = await admin
    .from("source_pages")
    .insert({ source_id: ready.id, page_number: 1, text: PAGE_TEXT });
  if (page.error) throw page.error;
  const chunks = await admin.rpc("save_source_chunks", {
    p_source_id: ready.id,
    p_language: "german",
    p_chunks: [{ chunkIndex: 0, pageNumber: 1, text: PAGE_TEXT }],
  });
  if (chunks.error) throw chunks.error;
  const exchange = await admin.from("chat_exchanges").insert({
    notebook_id: notebookId,
    question: "Wie lang ist die Frist?",
    result: {
      status: "answered",
      answers: [
        {
          text: "Drei Monate.",
          citations: [
            { sourceId: ready.id, sourceName: "ready.pdf", pageNumber: 1, quote: PAGE_TEXT },
          ],
        },
      ],
    },
  });
  if (exchange.error) throw exchange.error;
  return { notebookId, source: ready };
}

async function copyFor(user: TestUser, maxBytes = MAX_BYTES) {
  const { data, error } = await admin.rpc("copy_shared_demo", {
    p_user_id: user.id,
    p_max_bytes: maxBytes,
  });
  return { data: data as CopyResult | null, error };
}

async function rows(table: string, column: string, id: string) {
  const { data, error } = await admin.from(table).select("*").eq(column, id);
  if (error) throw error;
  return data;
}

describe("copy_shared_demo", () => {
  it("copies the notebook, its ready sources, pages, chunks and history to the user", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const demo = await seedSharedDemo(owner);

    const { data, error } = await copyFor(user);

    expect(error).toBeNull();
    const copy = (await rows("notebooks", "id", data!.notebookId))[0];
    expect(copy).toMatchObject({ name: "Demo", owner_id: user.id, demo_kind: "copy" });
    const sources = await rows("sources", "notebook_id", data!.notebookId);
    expect(sources).toHaveLength(1);
    expect(sources[0]).toMatchObject({
      name: "ready.pdf",
      status: "ready",
      size_bytes: 100,
      page_count: 1,
      language: "german",
      unreadable_pages: [2],
    });
    expect(sources[0].id).not.toBe(demo.source.id);
    expect(await rows("source_pages", "source_id", sources[0].id)).toMatchObject([
      { page_number: 1, text: PAGE_TEXT },
    ]);
    expect(await rows("source_chunks", "source_id", sources[0].id)).toMatchObject([
      { chunk_index: 0, page_number: 1, language: "german", text: PAGE_TEXT },
    ]);
    expect(await rows("chat_exchanges", "notebook_id", data!.notebookId)).toHaveLength(1);
  });

  it("points the citations of the history at the new sources", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const demo = await seedSharedDemo(owner);

    const { data } = await copyFor(user);

    const newSource = (await rows("sources", "notebook_id", data!.notebookId))[0];
    const exchange = (await rows("chat_exchanges", "notebook_id", data!.notebookId))[0];
    const text = JSON.stringify(exchange.result);
    expect(text).toContain(newSource.id);
    expect(text).not.toContain(demo.source.id);
    expect(exchange.question).toBe("Wie lang ist die Frist?");
  });

  it("names the files to copy, from the demo path to a new path of the user", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const demo = await seedSharedDemo(owner);

    const { data } = await copyFor(user);

    const newSource = (await rows("sources", "notebook_id", data!.notebookId))[0];
    expect(data!.files).toEqual([{ from: demo.source.path, to: newSource.storage_path }]);
    expect(newSource.storage_path).toBe(`${user.id}/${data!.notebookId}/${newSource.id}.pdf`);
  });

  it("leaves the demo as it was and keeps copy and demo apart", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const demo = await seedSharedDemo(owner);

    const { data } = await copyFor(user);
    await admin.from("notebooks").update({ name: "Meine Kopie" }).eq("id", data!.notebookId);
    await admin.from("sources").delete().eq("notebook_id", data!.notebookId);

    expect(await rows("sources", "notebook_id", demo.notebookId)).toHaveLength(3);
    expect(await rows("notebooks", "id", demo.notebookId)).toMatchObject([{ name: "Demo" }]);
    expect(await rows("chat_exchanges", "notebook_id", demo.notebookId)).toHaveLength(1);
  });

  it("makes the copy readable for its owner only", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const stranger = await createTestUser();
    await seedSharedDemo(owner);
    const { data } = await copyFor(user);

    const own = await (await signedInClient(user)).from("notebooks").select("id");
    const foreign = await (await signedInClient(stranger)).from("notebooks").select("id");

    expect(own.data).toEqual([{ id: data!.notebookId }]);
    expect(foreign.data).toEqual([]);
  });

  it("copies an empty demo too", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await admin.from("notebooks").insert({ name: "Demo", owner_id: owner.id, demo_kind: "shared" });

    const { data, error } = await copyFor(user);

    expect(error).toBeNull();
    expect(data!.files).toEqual([]);
  });

  it("refuses an admin", async () => {
    const owner = await createTestUser({ role: "admin" });
    await seedSharedDemo(owner);

    const { error } = await copyFor(await createTestUser({ role: "admin" }));

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("explains that there is no demo to copy", async () => {
    const { error } = await copyFor(await createTestUser());

    expect(error?.code).toBe(NOT_FOUND);
  });

  it("refuses a second copy", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner);
    await copyFor(user);

    const { error } = await copyFor(user);

    expect(error?.code).toBe(DUPLICATE_KEY);
    expect(await rows("notebooks", "owner_id", user.id)).toHaveLength(1);
  });

  it("copies nothing when the storage of the user would not suffice", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner, 100);

    const { error } = await copyFor(user, 99);

    expect(error?.code).toBe(QUOTA_EXCEEDED);
    expect(await rows("notebooks", "owner_id", user.id)).toEqual([]);
  });

  it("counts the files that the user has already", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner, 100);
    const own = await admin
      .from("notebooks")
      .insert({ name: "Privat", owner_id: user.id })
      .select("id")
      .single();
    await insertSource(own.data!.id as string, user.id, "ready", 950);

    const { error } = await copyFor(user, 1000);

    expect(error?.code).toBe(QUOTA_EXCEEDED);
  });

  it("cannot be called by a signed-in user", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner);

    const { error } = await (
      await signedInClient(user)
    ).rpc("copy_shared_demo", {
      p_user_id: user.id,
      p_max_bytes: MAX_BYTES,
    });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });
});
