import { afterAll, afterEach, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseDemoCopyStore } from "./supabase-demo-copy";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const MAX_BYTES = 1000;
const store = createSupabaseDemoCopyStore(admin, MAX_BYTES);

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

async function seedSharedDemo(ownerId: string) {
  const notebook = await admin
    .from("notebooks")
    .insert({ name: "Demo", owner_id: ownerId, demo_kind: "shared" })
    .select("id")
    .single();
  if (notebook.error) throw notebook.error;
  const source = await admin.from("sources").insert({
    notebook_id: notebook.data.id,
    name: "a.pdf",
    storage_path: `${ownerId}/${notebook.data.id}/a.pdf`,
    size_bytes: 100,
    status: "ready",
    page_count: 1,
  });
  if (source.error) throw source.error;
}

describe("the demo copy store against a real Supabase", () => {
  it("copies the demo and names the files, with the limit it was built with", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner.id);

    const outcome = await store.copyRows(user.id);

    expect(outcome).toMatchObject({ status: "copied", files: [{ from: expect.any(String) }] });
  });

  it("tells that there is no demo, that there is a copy and that an admin does not copy", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    expect(await store.copyRows(user.id)).toEqual({ status: "no-demo" });
    await seedSharedDemo(owner.id);
    expect(await store.copyRows(owner.id)).toEqual({ status: "forbidden" });
    await store.copyRows(user.id);

    expect(await store.copyRows(user.id)).toEqual({ status: "has-copy" });
  });

  it("tells that the storage of the user would not suffice", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner.id);
    const small = createSupabaseDemoCopyStore(admin, 99);

    expect(await small.copyRows(user.id)).toEqual({ status: "quota-exceeded" });
  });

  it("discards a notebook of the user and no notebook of somebody else", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    await seedSharedDemo(owner.id);
    const copied = await store.copyRows(user.id);
    if (copied.status !== "copied") throw new Error("not copied");

    await store.discard(copied.notebookId, owner.id);
    const stillThere = await admin.from("notebooks").select("id").eq("id", copied.notebookId);
    await store.discard(copied.notebookId, user.id);
    const gone = await admin.from("notebooks").select("id").eq("id", copied.notebookId);

    expect(stillThere.data).toHaveLength(1);
    expect(gone.data).toEqual([]);
  });
});
