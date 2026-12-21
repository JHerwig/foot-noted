import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseNotebookFiles } from "./supabase-notebook-files";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const files = createSupabaseNotebookFiles(admin);

async function addNotebookWithSource(ownerId: string, storagePath: string) {
  const { data: notebook } = await admin
    .from("notebooks")
    .insert({ name: "Notebook", owner_id: ownerId })
    .select("id")
    .single();
  await admin.from("sources").insert({
    notebook_id: notebook?.id,
    name: "a.pdf",
    storage_path: storagePath,
    size_bytes: 1,
  });
}

describe("files of a user against a real Supabase", () => {
  it("lists the files of all notebooks of this user and nobody else's", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    await addNotebookWithSource(user.id, `${user.id}/first`);
    await addNotebookWithSource(user.id, `${user.id}/second`);
    await addNotebookWithSource(other.id, `${other.id}/third`);

    const paths = await files.listPathsOfOwner(user.id);

    expect(paths.toSorted()).toEqual([`${user.id}/first`, `${user.id}/second`]);
  });

  it("lists nothing for a user without notebooks", async () => {
    const user = await createTestUser();

    expect(await files.listPathsOfOwner(user.id)).toEqual([]);
  });
});
