import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signedInSessionConfig } from "@/test-support/session";
import { getNotebookStorage, getSourceSizes } from "../application/source-sizes";
import { createSupabaseSourceSizeReader } from "./supabase-source-size-reader";

afterAll(deleteCreatedUsers);

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

async function notebookWithSources(user: TestUser, sizes: number[]) {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const notebookId = data.id as string;
  const rows = sizes.map((sizeBytes, index) => ({
    notebook_id: notebookId,
    name: `Quelle ${index}.pdf`,
    storage_path: `${user.id}/${notebookId}/filler-${index}.pdf`,
    size_bytes: sizeBytes,
    status: "ready",
  }));
  const inserted = await adminClient().from("sources").insert(rows).select("id");
  if (inserted.error) throw inserted.error;
  return { notebookId, sourceIds: inserted.data.map((row) => row.id as string) };
}

async function readerFor(user: TestUser) {
  return createSupabaseSourceSizeReader(await signedInSessionConfig(user));
}

describe("source sizes against a real Supabase", () => {
  it("returns the size of each source and the sum per notebook", async () => {
    const user = await createTestUser();
    const first = await notebookWithSources(user, [1000, 2500]);
    const second = await notebookWithSources(user, [40]);
    const sizes = await readerFor(user);

    const perSource = await getSourceSizes(first.notebookId, { sizes });
    const perNotebook = await getNotebookStorage({ sizes });

    expect(perSource).toEqual({
      status: "ok",
      bytesBySourceId: { [first.sourceIds[0]!]: 1000, [first.sourceIds[1]!]: 2500 },
    });
    expect(perNotebook).toEqual({
      status: "ok",
      bytesByNotebookId: { [first.notebookId]: 3500, [second.notebookId]: 40 },
    });
  });

  it("shows nothing of the sources of other users", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const owned = await notebookWithSources(owner, [500]);
    const sizes = await readerFor(stranger);

    expect(await getSourceSizes(owned.notebookId, { sizes })).toEqual({
      status: "ok",
      bytesBySourceId: {},
    });
    expect(await getNotebookStorage({ sizes })).toEqual({ status: "ok", bytesByNotebookId: {} });
  });
});
