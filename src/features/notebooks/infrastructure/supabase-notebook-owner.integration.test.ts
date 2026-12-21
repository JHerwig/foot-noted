import { afterAll, afterEach, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseNotebookOwnerLookup } from "./supabase-notebook-owner";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const owners = createSupabaseNotebookOwnerLookup(admin);

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

async function seed(ownerId: string, demoKind: "shared" | "copy" | null) {
  const notebook = await admin
    .from("notebooks")
    .insert({ name: "Demo", owner_id: ownerId, demo_kind: demoKind })
    .select("id")
    .single();
  if (notebook.error) throw notebook.error;
  const source = await admin
    .from("sources")
    .insert({
      notebook_id: notebook.data.id,
      name: "a.pdf",
      storage_path: `${ownerId}/${notebook.data.id}/a.pdf`,
      size_bytes: 10,
      status: "ready",
    })
    .select("id")
    .single();
  if (source.error) throw source.error;
  return { notebookId: notebook.data.id as string, sourceId: source.data.id as string };
}

describe("the notebook owner lookup against a real Supabase", () => {
  it("names the owner and the demo kind of a notebook and of a source", async () => {
    const owner = await createTestUser({ role: "admin" });
    const { notebookId, sourceId } = await seed(owner.id, "shared");

    expect(await owners.ofNotebook(notebookId)).toEqual({ ownerId: owner.id, demoKind: "shared" });
    expect(await owners.ofSource(sourceId)).toEqual({ ownerId: owner.id, demoKind: "shared" });
  });

  it("leaves the demo kind out for an ordinary notebook", async () => {
    const owner = await createTestUser();
    const { notebookId, sourceId } = await seed(owner.id, null);

    expect(await owners.ofNotebook(notebookId)).toEqual({ ownerId: owner.id });
    expect(await owners.ofSource(sourceId)).toEqual({ ownerId: owner.id });
  });

  it("finds nothing for an unknown id and for something that is no id", async () => {
    expect(await owners.ofNotebook(crypto.randomUUID())).toBeNull();
    expect(await owners.ofSource(crypto.randomUUID())).toBeNull();
    expect(await owners.ofNotebook("nope")).toBeNull();
    expect(await owners.ofSource("nope")).toBeNull();
  });
});
