import { afterAll, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
  type TestUser,
} from "@/test-support/supabase";
import { signedInSessionConfig } from "@/test-support/session";
import type { SupabaseSessionConfig } from "@/features/auth";
import { indexSource } from "../application/index-source";
import { searchSources } from "../application/search-sources";
import { createSupabaseChunkSearch } from "./supabase-chunk-search";
import { createSupabaseIndexStore } from "./supabase-index-store";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const index = createSupabaseIndexStore(admin);

const GERMAN_PAGE =
  "Der Mietvertrag wird von der Gemeinde mit dem Eigentümer geschlossen und ist nicht übertragbar, wenn die Frist abläuft. Die Kündigung der Wohnungen ist schriftlich zu erklären.";
const ENGLISH_PAGE =
  "The lease is signed by the city with the owner and it is not transferable, which is the case for this one. Running tracks are maintained by the club.";

async function readySource(
  user: TestUser,
  notebookId: string,
  name: string,
  pages: string[],
  status = "ready",
) {
  const { data, error } = await admin
    .from("sources")
    .insert({
      notebook_id: notebookId,
      name,
      storage_path: `${user.id}/${notebookId}/${name}-${Math.random()}.pdf`,
      size_bytes: 10,
      status,
    })
    .select("id")
    .single();
  if (error) throw error;
  const sourceId = data.id as string;
  await admin
    .from("source_pages")
    .insert(pages.map((text, i) => ({ source_id: sourceId, page_number: i + 1, text })));
  await indexSource(sourceId, { index });
  return sourceId;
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

// Signing in is rate limited, so a user signs in once however often they search.
const sessions = new Map<string, SupabaseSessionConfig>();

async function searchAs(user: TestUser, notebookId: string, query: string) {
  const config = sessions.get(user.id) ?? (await signedInSessionConfig(user));
  sessions.set(user.id, config);
  const chunks = createSupabaseChunkSearch(config);
  return searchSources({ notebookId, query }, { chunks });
}

describe("searching sources against a real Supabase", () => {
  it("finds the page that contains a term, ranked and with its source", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    const sourceId = await readySource(user, notebookId, "Mietvertrag", [
      "Vorwort ohne Bezug.",
      GERMAN_PAGE,
    ]);

    const result = await searchAs(user, notebookId, "Kündigung");

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.hits).toHaveLength(1);
    expect(result.hits[0]).toMatchObject({
      sourceId,
      sourceName: "Mietvertrag",
      pageNumber: 2,
    });
  });

  it("stems words in the language of the source", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await readySource(user, notebookId, "Deutsch", [GERMAN_PAGE]);
    await readySource(user, notebookId, "Englisch", [ENGLISH_PAGE]);

    const german = await searchAs(user, notebookId, "Wohnung");
    const english = await searchAs(user, notebookId, "track");

    expect(german).toMatchObject({ hits: [{ sourceName: "Deutsch" }] });
    expect(english).toMatchObject({ hits: [{ sourceName: "Englisch" }] });
  });

  it("finds nothing for a term that is not in the text", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await readySource(user, notebookId, "Mietvertrag", [GERMAN_PAGE]);

    expect(await searchAs(user, notebookId, "Raumfahrt")).toEqual({ status: "ok", hits: [] });
  });

  it("searches only the notebook that was asked for", async () => {
    const user = await createTestUser();
    const first = await notebookOf(user);
    const second = await notebookOf(user);
    await readySource(user, first, "Erstes", [GERMAN_PAGE]);
    await readySource(user, second, "Zweites", [GERMAN_PAGE]);

    expect(await searchAs(user, second, "Kündigung")).toMatchObject({
      hits: [{ sourceName: "Zweites" }],
    });
  });

  it("does not find the sources of somebody else, even with their notebook id", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner);
    await readySource(owner, notebookId, "Privat", [GERMAN_PAGE]);

    expect(await searchAs(stranger, notebookId, "Kündigung")).toEqual({ status: "ok", hits: [] });
  });

  it("does not find a source that is not ready", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await readySource(user, notebookId, "Unfertig", [GERMAN_PAGE], "processing");

    expect(await searchAs(user, notebookId, "Kündigung")).toEqual({ status: "ok", hits: [] });
  });

  it("handles input that is not valid search syntax", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await readySource(user, notebookId, "Mietvertrag", [GERMAN_PAGE]);

    for (const query of ['"', "&&|| !!", "(((", "Kündigung OR"]) {
      expect((await searchAs(user, notebookId, query)).status).toBe("ok");
    }
  });

  it("does not let users write chunks or call the saving function", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    const sourceId = await readySource(user, notebookId, "Mietvertrag", [GERMAN_PAGE]);
    const client = await signedInClient(user);

    const insert = await client.from("source_chunks").insert({
      source_id: sourceId,
      chunk_index: 99,
      page_number: 1,
      language: "simple",
      text: "x",
    });
    const rpc = await client.rpc("save_source_chunks", {
      p_source_id: sourceId,
      p_language: "simple",
      p_chunks: [],
    });

    expect(insert.error).not.toBeNull();
    expect(rpc.error).not.toBeNull();
  });

  it("replaces the chunks when a source is indexed again", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    const sourceId = await readySource(user, notebookId, "Mietvertrag", [GERMAN_PAGE]);

    await indexSource(sourceId, { index });

    const { count } = await admin
      .from("source_chunks")
      .select("*", { count: "exact", head: true })
      .eq("source_id", sourceId);
    expect(count).toBe(1);
  });
});
