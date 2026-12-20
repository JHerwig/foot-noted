import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { emptySessionConfig, signedInSessionConfig } from "@/test-support/session";
import { createSupabaseNotebookRepository } from "./supabase-notebook-repository";

afterAll(deleteCreatedUsers);

async function repositoryFor(user: Awaited<ReturnType<typeof createTestUser>>) {
  return createSupabaseNotebookRepository(await signedInSessionConfig(user));
}

describe("notebook repository against a real Supabase", () => {
  it("tells the demo kind of a notebook and leaves it out for an ordinary one", async () => {
    const user = await createTestUser();
    const repository = await repositoryFor(user);
    const copy = await repository.create("Demo");
    const ordinary = await repository.create("Normal");
    const { error } = await adminClient()
      .from("notebooks")
      .update({ demo_kind: "copy" })
      .eq("id", copy.id);
    expect(error).toBeNull();

    expect((await repository.find(copy.id))?.demoKind).toBe("copy");
    expect(await repository.find(ordinary.id)).not.toHaveProperty("demoKind");
    expect((await repository.list()).map(({ name }) => name)).toEqual(["Normal", "Demo"]);
  });

  it("creates a notebook that the owner can list and find, newest first", async () => {
    const repository = await repositoryFor(await createTestUser());

    const first = await repository.create("Erstes");
    const second = await repository.create("Zweites");

    expect(first).toMatchObject({ name: "Erstes", sourceCount: 0, questionCount: 0 });
    expect((await repository.list()).map((notebook) => notebook.name)).toEqual([
      "Zweites",
      "Erstes",
    ]);
    expect(await repository.find(second.id)).toEqual(second);
  });

  it("counts the stored questions of each notebook of its own", async () => {
    const user = await createTestUser();
    const repository = await repositoryFor(user);
    const busy = await repository.create("Mit Fragen");
    const quiet = await repository.create("Ohne Fragen");
    const stranger = await (await repositoryFor(await createTestUser())).create("Fremd");
    const outcome = { status: "no-answer", reason: "no-passage", understood: "x", rewritten: true };
    const exchange = (notebookId: string) => ({
      notebook_id: notebookId,
      question: "Frage",
      result: { ...outcome, sources: [] },
    });
    const { error } = await adminClient()
      .from("chat_exchanges")
      .insert([exchange(busy.id), exchange(busy.id), exchange(stranger.id)]);
    expect(error).toBeNull();

    expect((await repository.find(busy.id))?.questionCount).toBe(2);
    expect((await repository.find(quiet.id))?.questionCount).toBe(0);
    expect(
      (await repository.list()).map(({ name, questionCount }) => [name, questionCount]),
    ).toEqual([
      ["Ohne Fragen", 0],
      ["Mit Fragen", 2],
    ]);
  });

  it("stores the owner the database knows, not one the client names", async () => {
    const user = await createTestUser();
    const repository = await repositoryFor(user);

    const notebook = await repository.create("Meins");

    const { data } = await adminClient()
      .from("notebooks")
      .select("owner_id")
      .eq("id", notebook.id)
      .single();
    expect(data?.owner_id).toBe(user.id);
  });

  it("does not show notebooks of other users, neither listed nor by id", async () => {
    const owner = await repositoryFor(await createTestUser());
    const stranger = await repositoryFor(await createTestUser());
    const notebook = await owner.create("Privat");

    expect(await stranger.list()).toEqual([]);
    expect(await stranger.find(notebook.id)).toBeNull();
  });

  it("counts the sources of each notebook, in every status, and only the owner's", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const repository = await repositoryFor(owner);
    const empty = await repository.create("Leer");
    const filled = await repository.create("Gefüllt");
    const foreign = await (await repositoryFor(stranger)).create("Fremd");
    const row = (notebookId: string, index: number, status: string) => ({
      notebook_id: notebookId,
      name: `Quelle ${index}.pdf`,
      storage_path: `${notebookId}/filler-${index}.pdf`,
      size_bytes: 10,
      status,
    });
    const { error } = await adminClient()
      .from("sources")
      .insert([
        row(filled.id, 1, "uploading"),
        row(filled.id, 2, "processing"),
        row(filled.id, 3, "ready"),
        row(filled.id, 4, "failed"),
        row(foreign.id, 5, "ready"),
      ]);
    if (error) throw error;

    const listed = await repository.list();

    expect(listed.find((notebook) => notebook.id === empty.id)?.sourceCount).toBe(0);
    expect(listed.find((notebook) => notebook.id === filled.id)?.sourceCount).toBe(4);
    expect((await repository.find(filled.id))?.sourceCount).toBe(4);
  });

  it("rejects names the database does not allow", async () => {
    const repository = await repositoryFor(await createTestUser());

    await expect(repository.create("")).rejects.toThrow();
    await expect(repository.create("  padded ")).rejects.toThrow();
    await expect(repository.create("a".repeat(81))).rejects.toThrow();
  });

  it("refuses a request that names another owner", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const config = await signedInSessionConfig(intruder);

    const { error } = await createSessionClient(config)
      .from("notebooks")
      .insert({ name: "Untergeschoben", owner_id: owner.id });

    expect(error).not.toBeNull();
  });

  it("is unavailable without a session", async () => {
    const repository = createSupabaseNotebookRepository(emptySessionConfig());

    await expect(repository.list()).rejects.toThrow();
    await expect(repository.create("Ohne Anmeldung")).rejects.toThrow();
  });

  it("removes a user's notebooks together with the user", async () => {
    const user = await createTestUser();
    const notebook = await (await repositoryFor(user)).create("Weg damit");

    await adminClient().auth.admin.deleteUser(user.id);

    const { data } = await adminClient().from("notebooks").select("id").eq("id", notebook.id);
    expect(data).toEqual([]);
  });
});
