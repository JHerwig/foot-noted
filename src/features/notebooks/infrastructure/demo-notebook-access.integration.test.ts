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
const DUPLICATE_KEY = "23505";

type DemoKind = "shared" | "copy" | null;
type Seeded = { notebookId: string; sourceId: string };

// There is at most one shared demo in the whole database, so each test starts without one.
afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

// A notebook of `owner` with one ready source, its page, its chunk and one stored question.
async function seedNotebook(
  owner: TestUser,
  name: string,
  demoKind: DemoKind = null,
): Promise<Seeded> {
  const notebook = await admin
    .from("notebooks")
    .insert({ name, owner_id: owner.id, demo_kind: demoKind })
    .select("id")
    .single();
  if (notebook.error) throw notebook.error;
  const notebookId = notebook.data.id as string;

  const source = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name: "Vertrag.pdf",
      storage_path: `${owner.id}/${notebookId}/${crypto.randomUUID()}.pdf`,
      size_bytes: 10,
      status: "ready",
    })
    .select("id")
    .single();
  if (source.error) throw source.error;
  const sourceId = source.data.id as string;

  const page = await admin
    .from("source_pages")
    .insert({ source_id: sourceId, page_number: 1, text: PAGE_TEXT });
  if (page.error) throw page.error;
  const chunks = await admin.rpc("save_source_chunks", {
    p_source_id: sourceId,
    p_language: "german",
    p_chunks: [{ chunkIndex: 0, pageNumber: 1, text: PAGE_TEXT }],
  });
  if (chunks.error) throw chunks.error;
  const exchange = await admin.from("chat_exchanges").insert({
    notebook_id: notebookId,
    question: "Wie lang ist die Frist?",
    result: { status: "no-answer", reason: "no-passage", understood: "Frist", sources: [] },
  });
  if (exchange.error) throw exchange.error;
  return { notebookId, sourceId };
}

async function visibleTo(user: TestUser, seeded: Seeded) {
  const client = await signedInClient(user);
  const count = async (table: string, column: string, id: string) => {
    const { data, error } = await client.from(table).select(column).eq(column, id);
    if (error) throw error;
    return data.length;
  };
  return {
    notebooks: await count("notebooks", "id", seeded.notebookId),
    sources: await count("sources", "id", seeded.sourceId),
    pages: await count("source_pages", "source_id", seeded.sourceId),
    chunks: await count("source_chunks", "source_id", seeded.sourceId),
    history: await count("chat_exchanges", "notebook_id", seeded.notebookId),
  };
}

async function nameOf(notebookId: string) {
  const { data } = await admin.from("notebooks").select("name").eq("id", notebookId).single();
  return data?.name as string | undefined;
}

async function demoKindOf(notebookId: string) {
  const { data } = await admin.from("notebooks").select("demo_kind").eq("id", notebookId).single();
  return data?.demo_kind as DemoKind | undefined;
}

const EVERYTHING = { notebooks: 1, sources: 1, pages: 1, chunks: 1, history: 1 };
const NOTHING = { notebooks: 0, sources: 0, pages: 0, chunks: 0, history: 0 };

describe("the shared demo notebook", () => {
  it("is read in full by another admin, with its sources, pages, chunks and history", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seedNotebook(owner, "Demo", "shared");

    expect(await visibleTo(other, demo)).toEqual(EVERYTHING);
  });

  it("can be searched by another admin", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seedNotebook(owner, "Demo", "shared");

    const client = await signedInClient(other);
    const { data, error } = await client.rpc("search_chunks_of_source", {
      p_source_id: demo.sourceId,
      p_query: "Kündigungsfrist",
      p_limit: 5,
    });

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  it("is shared whatever its title is", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seedNotebook(owner, "Mietrecht für Einsteiger", "shared");

    expect((await visibleTo(other, demo)).notebooks).toBe(1);
  });

  it("is not read by an ordinary user, neither the notebook nor anything in it", async () => {
    const owner = await createTestUser({ role: "admin" });
    const stranger = await createTestUser();
    const demo = await seedNotebook(owner, "Demo", "shared");

    expect(await visibleTo(stranger, demo)).toEqual(NOTHING);
  });

  it("cannot be searched by an ordinary user", async () => {
    const owner = await createTestUser({ role: "admin" });
    const stranger = await createTestUser();
    const demo = await seedNotebook(owner, "Demo", "shared");

    const client = await signedInClient(stranger);
    const { data } = await client.rpc("search_chunks_of_source", {
      p_source_id: demo.sourceId,
      p_query: "Kündigungsfrist",
      p_limit: 5,
    });

    expect(data).toHaveLength(0);
  });
});

describe("a notebook that is not the shared demo", () => {
  it("stays private when an admin calls it Demo", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebook = await seedNotebook(owner, "Demo");

    expect(await visibleTo(other, notebook)).toEqual(NOTHING);
  });

  it("stays private when an ordinary user calls it Demo", async () => {
    const user = await createTestUser();
    const reader = await createTestUser({ role: "admin" });
    const stranger = await createTestUser();
    const notebook = await seedNotebook(user, "Demo");

    expect(await visibleTo(reader, notebook)).toEqual(NOTHING);
    expect(await visibleTo(stranger, notebook)).toEqual(NOTHING);
    expect(await visibleTo(user, notebook)).toEqual(EVERYTHING);
  });

  it("stays private when it is the copy of an ordinary user", async () => {
    const user = await createTestUser();
    const reader = await createTestUser({ role: "admin" });
    const stranger = await createTestUser();
    const copy = await seedNotebook(user, "Demo", "copy");

    expect(await visibleTo(reader, copy)).toEqual(NOTHING);
    expect(await visibleTo(stranger, copy)).toEqual(NOTHING);
    expect(await visibleTo(user, copy)).toEqual(EVERYTHING);
  });
});

describe("the demo kind of a notebook", () => {
  it("allows only one shared demo", async () => {
    const first = await createTestUser({ role: "admin" });
    const second = await createTestUser({ role: "admin" });
    await seedNotebook(first, "Demo", "shared");

    const { error } = await admin
      .from("notebooks")
      .insert({ name: "Demo 2", owner_id: second.id, demo_kind: "shared" });

    expect(error?.code).toBe(DUPLICATE_KEY);
  });

  it("allows any number of copies", async () => {
    const first = await createTestUser();
    const second = await createTestUser();
    await seedNotebook(first, "Demo", "copy");

    const { error } = await admin
      .from("notebooks")
      .insert({ name: "Demo", owner_id: second.id, demo_kind: "copy" });

    expect(error).toBeNull();
  });

  it.each([
    ["an ordinary user", {}],
    ["an admin", { role: "admin" as const }],
  ])("cannot be set by %s through the API", async (_label, options) => {
    const user = await createTestUser(options);
    const client = await signedInClient(user);

    const insert = await client.from("notebooks").insert({ name: "Demo", demo_kind: "shared" });
    const own = await seedNotebook(user, "Eigenes");
    const update = await client
      .from("notebooks")
      .update({ demo_kind: "shared" })
      .eq("id", own.notebookId);

    expect(insert.error).not.toBeNull();
    expect(update.error).not.toBeNull();
    expect(await demoKindOf(own.notebookId)).toBeNull();
  });
});

describe("changing the shared demo", () => {
  it("lets another admin rename it, whatever the new title is", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seedNotebook(owner, "Demo", "shared");

    const client = await signedInClient(other);
    const { data } = await client
      .from("notebooks")
      .update({ name: "Mietrecht" })
      .eq("id", demo.notebookId)
      .select("id");

    expect(data).toHaveLength(1);
    expect(await nameOf(demo.notebookId)).toBe("Mietrecht");
    expect(await demoKindOf(demo.notebookId)).toBe("shared");
  });

  it("lets another admin delete it with everything in it", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seedNotebook(owner, "Demo", "shared");

    const client = await signedInClient(other);
    const { data } = await client.from("notebooks").delete().eq("id", demo.notebookId).select("id");

    expect(data).toHaveLength(1);
    expect(await visibleTo(owner, demo)).toEqual(NOTHING);
  });

  it("does not let an ordinary user rename or delete it", async () => {
    const owner = await createTestUser({ role: "admin" });
    const stranger = await createTestUser();
    const demo = await seedNotebook(owner, "Demo", "shared");

    const client = await signedInClient(stranger);
    await client.from("notebooks").update({ name: "Gehackt" }).eq("id", demo.notebookId);
    await client.from("notebooks").delete().eq("id", demo.notebookId);

    expect(await nameOf(demo.notebookId)).toBe("Demo");
  });

  it.each([
    ["a private notebook of an admin", "admin" as const, null],
    ["the copy of a user", undefined, "copy" as const],
  ])("does not let another admin change or delete %s", async (_label, role, kind) => {
    const owner = await createTestUser(role ? { role } : {});
    const other = await createTestUser({ role: "admin" });
    const notebook = await seedNotebook(owner, "Notizen", kind);

    const client = await signedInClient(other);
    await client.from("notebooks").update({ name: "Gehackt" }).eq("id", notebook.notebookId);
    await client.from("notebooks").delete().eq("id", notebook.notebookId);

    expect(await nameOf(notebook.notebookId)).toBe("Notizen");
  });
});
