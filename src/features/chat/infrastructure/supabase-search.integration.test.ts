import { afterAll, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import type { SupabaseSessionConfig } from "@/features/auth";
import { createSupabaseNotebookSources } from "./supabase-notebook-sources";
import { createSupabaseSourceSearcher } from "./supabase-source-searcher";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const GERMAN =
  "Der Mietvertrag wird von der Gemeinde mit dem Eigentümer geschlossen und ist nicht übertragbar, wenn die Frist abläuft. Die Kündigung der Wohnungen ist schriftlich zu erklären.";

// Signing in is rate limited, so a user signs in once however often they search.
const sessions = new Map<string, SupabaseSessionConfig>();
async function sessionOf(user: TestUser) {
  const config = sessions.get(user.id) ?? (await signedInSessionConfig(user));
  sessions.set(user.id, config);
  return config;
}

async function notebookOf(user: TestUser) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function indexedSource(user: TestUser, notebookId: string, name: string, status = "ready") {
  const { data, error } = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name,
      storage_path: `${user.id}/${notebookId}/${crypto.randomUUID()}.pdf`,
      size_bytes: 10,
      status,
    })
    .select("id")
    .single();
  if (error) throw error;
  const sourceId = data.id as string;
  await admin.rpc("save_source_chunks", {
    p_source_id: sourceId,
    p_language: "german",
    p_chunks: [{ chunkIndex: 0, pageNumber: 4, text: GERMAN }],
  });
  return sourceId;
}

describe("searching one source against a real Supabase", () => {
  it("finds the page of a term in the source of the user", async () => {
    const user = await createTestUser();
    const sourceId = await indexedSource(user, await notebookOf(user), "Mietvertrag");
    const searcher = createSupabaseSourceSearcher(await sessionOf(user));

    const hits = await searcher.search(sourceId, 'Kündigung or "notice period"', 5);

    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ pageNumber: 4, chunkIndex: 0 });
    expect(hits[0]?.text).toContain("Kündigung");
  });

  it("finds a word through its stem in the language of the source", async () => {
    const user = await createTestUser();
    const sourceId = await indexedSource(user, await notebookOf(user), "Mietvertrag");
    const searcher = createSupabaseSourceSearcher(await sessionOf(user));

    expect(await searcher.search(sourceId, "Wohnung", 5)).toHaveLength(1);
  });

  it("finds nothing for another term", async () => {
    const user = await createTestUser();
    const sourceId = await indexedSource(user, await notebookOf(user), "Mietvertrag");
    const searcher = createSupabaseSourceSearcher(await sessionOf(user));

    expect(await searcher.search(sourceId, "Raumfahrt or Rakete", 5)).toEqual([]);
  });

  it("finds nothing in the source of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const sourceId = await indexedSource(owner, await notebookOf(owner), "Privat");
    const searcher = createSupabaseSourceSearcher(await sessionOf(stranger));

    expect(await searcher.search(sourceId, "Kündigung", 5)).toEqual([]);
  });

  it("finds nothing in a source that is not ready", async () => {
    const user = await createTestUser();
    const sourceId = await indexedSource(user, await notebookOf(user), "Läuft", "processing");
    const searcher = createSupabaseSourceSearcher(await sessionOf(user));

    expect(await searcher.search(sourceId, "Kündigung", 5)).toEqual([]);
  });

  it("copes with a query made of syntax characters", async () => {
    const user = await createTestUser();
    const sourceId = await indexedSource(user, await notebookOf(user), "Mietvertrag");
    const searcher = createSupabaseSourceSearcher(await sessionOf(user));

    for (const query of ['"', "(((", "or", "a or"]) {
      await expect(searcher.search(sourceId, query, 5)).resolves.toBeInstanceOf(Array);
    }
  });
});

describe("listing the sources of a notebook against a real Supabase", () => {
  it("lists the sources of the user with their status, oldest first", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await indexedSource(user, notebookId, "Erste");
    await indexedSource(user, notebookId, "Zweite", "processing");
    const lister = createSupabaseNotebookSources(await sessionOf(user));

    const sources = await lister.list(notebookId);

    expect(sources.map((source) => [source.name, source.status])).toEqual([
      ["Erste", "ready"],
      ["Zweite", "processing"],
    ]);
  });

  it("lists nothing for the notebook of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner);
    await indexedSource(owner, notebookId, "Privat");
    const lister = createSupabaseNotebookSources(await sessionOf(stranger));

    expect(await lister.list(notebookId)).toEqual([]);
  });
});
