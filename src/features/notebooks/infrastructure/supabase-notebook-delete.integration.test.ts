import { afterAll, describe, expect, it } from "vitest";
import { createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signedInSessionConfig } from "@/test-support/session";
import { createSupabaseNotebookRepository } from "./supabase-notebook-repository";

afterAll(deleteCreatedUsers);

async function repositoryFor(user: Awaited<ReturnType<typeof createTestUser>>) {
  return createSupabaseNotebookRepository(await signedInSessionConfig(user));
}

describe("deleting notebooks against a real Supabase", () => {
  it("deletes the notebook of the owner", async () => {
    const repository = await repositoryFor(await createTestUser());
    const keep = await repository.create("Bleibt");
    const gone = await repository.create("Muss weg");

    expect(await repository.remove(gone.id)).toBe(true);

    expect(await repository.find(gone.id)).toBeNull();
    expect((await repository.list()).map((notebook) => notebook.id)).toEqual([keep.id]);
  });

  it("reports a notebook that is already gone", async () => {
    const repository = await repositoryFor(await createTestUser());
    const notebook = await repository.create("Einmal");
    await repository.remove(notebook.id);

    expect(await repository.remove(notebook.id)).toBe(false);
  });

  it("cannot delete a notebook of someone else", async () => {
    const owner = await repositoryFor(await createTestUser());
    const stranger = await repositoryFor(await createTestUser());
    const notebook = await owner.create("Privat");

    expect(await stranger.remove(notebook.id)).toBe(false);

    expect(await owner.find(notebook.id)).not.toBeNull();
  });
});
