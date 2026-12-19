import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signedInSessionConfig } from "@/test-support/session";
import { createSupabaseNotebookRepository } from "./supabase-notebook-repository";

afterAll(deleteCreatedUsers);

async function repositoryFor(user: Awaited<ReturnType<typeof createTestUser>>) {
  return createSupabaseNotebookRepository(await signedInSessionConfig(user));
}

describe("renaming notebooks against a real Supabase", () => {
  it("renames the notebook and moves updated_at forward", async () => {
    const repository = await repositoryFor(await createTestUser());
    const notebook = await repository.create("Alt");
    const before = await adminClient()
      .from("notebooks")
      .select("updated_at")
      .eq("id", notebook.id)
      .single();

    const renamed = await repository.rename(notebook.id, "Neu");

    expect(renamed).toMatchObject({ id: notebook.id, name: "Neu" });
    expect((await repository.find(notebook.id))?.name).toBe("Neu");
    const after = await adminClient()
      .from("notebooks")
      .select("updated_at, created_at")
      .eq("id", notebook.id)
      .single();
    expect(new Date(after.data?.updated_at).getTime()).toBeGreaterThan(
      new Date(before.data?.updated_at).getTime(),
    );
    expect(after.data?.created_at).not.toBe(after.data?.updated_at);
  });

  it("cannot rename a notebook of someone else", async () => {
    const owner = await repositoryFor(await createTestUser());
    const stranger = await repositoryFor(await createTestUser());
    const notebook = await owner.create("Privat");

    expect(await stranger.rename(notebook.id, "Gekapert")).toBeNull();

    expect((await owner.find(notebook.id))?.name).toBe("Privat");
  });

  it("rejects names the database does not allow", async () => {
    const repository = await repositoryFor(await createTestUser());
    const notebook = await repository.create("Gültig");

    await expect(repository.rename(notebook.id, "")).rejects.toThrow();
    await expect(repository.rename(notebook.id, "a".repeat(81))).rejects.toThrow();
    expect((await repository.find(notebook.id))?.name).toBe("Gültig");
  });

  it("does not let the owner be changed through the Data API", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const notebook = await (await repositoryFor(owner)).create("Meins");
    const client = createSessionClient(await signedInSessionConfig(owner));

    const { error } = await client
      .from("notebooks")
      .update({ owner_id: other.id })
      .eq("id", notebook.id);

    expect(error).not.toBeNull();
  });
});
