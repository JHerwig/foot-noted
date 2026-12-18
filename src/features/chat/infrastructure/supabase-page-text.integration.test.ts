import { afterAll, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import { createSupabasePageTextReader } from "./supabase-page-text";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();

async function sourceWithPages(user: TestUser, pages: string[]) {
  const { data: notebook, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const { data: source, error: sourceError } = await admin
    .from("sources")
    .insert({
      notebook_id: notebook.id,
      name: "Skript",
      storage_path: `${user.id}/${notebook.id}/${crypto.randomUUID()}.pdf`,
      size_bytes: 10,
      status: "ready",
    })
    .select("id")
    .single();
  if (sourceError) throw sourceError;
  await admin
    .from("source_pages")
    .insert(pages.map((text, index) => ({ source_id: source.id, page_number: index + 1, text })));
  return source.id as string;
}

describe("reading page texts against a real Supabase", () => {
  it("returns the pages that were asked for, and only those", async () => {
    const user = await createTestUser();
    const sourceId = await sourceWithPages(user, ["Eins", "Zwei", "Drei"]);
    const reader = createSupabasePageTextReader(await signedInSessionConfig(user));

    const pages = await reader.read([
      { sourceId, pageNumber: 1 },
      { sourceId, pageNumber: 3 },
    ]);

    expect(pages.map((page) => [page.pageNumber, page.text]).sort()).toEqual([
      [1, "Eins"],
      [3, "Drei"],
    ]);
  });

  it("returns nothing for the pages of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const sourceId = await sourceWithPages(owner, ["Geheim"]);
    const reader = createSupabasePageTextReader(await signedInSessionConfig(stranger));

    expect(await reader.read([{ sourceId, pageNumber: 1 }])).toEqual([]);
  });

  it("ignores an id that is not a UUID", async () => {
    const user = await createTestUser();
    const reader = createSupabasePageTextReader(await signedInSessionConfig(user));

    expect(await reader.read([{ sourceId: "nope", pageNumber: 1 }])).toEqual([]);
  });
});
