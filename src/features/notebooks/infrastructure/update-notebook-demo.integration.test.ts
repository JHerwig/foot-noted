import { afterAll, afterEach, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
  type TestUser,
} from "@/test-support/supabase";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "P0002";
const NOT_ALLOWED = "P0003";
const DEMO_EXISTS = "P0004";

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

async function seed(owner: TestUser, name: string, demoKind: "shared" | "copy" | null = null) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name, owner_id: owner.id, demo_kind: demoKind })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function update(
  user: TestUser,
  notebookId: string,
  options: { name?: string; shared: boolean; replace?: boolean },
) {
  const client = await signedInClient(user);
  return client.rpc("update_notebook_demo", {
    p_notebook_id: notebookId,
    p_name: options.name ?? "Neuer Name",
    p_shared: options.shared,
    p_replace: options.replace ?? false,
  });
}

async function stateOf(notebookId: string) {
  const { data } = await admin
    .from("notebooks")
    .select("name, demo_kind")
    .eq("id", notebookId)
    .single();
  return data as { name: string; demo_kind: string | null };
}

describe("update_notebook_demo", () => {
  it("makes a notebook of the admin the shared demo when there is none, and renames it", async () => {
    const adminUser = await createTestUser({ role: "admin" });
    const id = await seed(adminUser, "Mietrecht");

    const { error } = await update(adminUser, id, { name: "Demo", shared: true });

    expect(error).toBeNull();
    expect(await stateOf(id)).toEqual({ name: "Demo", demo_kind: "shared" });
  });

  it("refuses to replace another demo without being told to, and changes nothing", async () => {
    const first = await createTestUser({ role: "admin" });
    const second = await createTestUser({ role: "admin" });
    const demo = await seed(first, "Demo", "shared");
    const mine = await seed(second, "Mietrecht");

    const { error } = await update(second, mine, { name: "Anders", shared: true });

    expect(error?.code).toBe(DEMO_EXISTS);
    expect(await stateOf(demo)).toEqual({ name: "Demo", demo_kind: "shared" });
    expect(await stateOf(mine)).toEqual({ name: "Mietrecht", demo_kind: null });
  });

  it("swaps the demo in one step when told to: the old one is private again", async () => {
    const first = await createTestUser({ role: "admin" });
    const second = await createTestUser({ role: "admin" });
    const demo = await seed(first, "Demo", "shared");
    const mine = await seed(second, "Mietrecht");

    const { error } = await update(second, mine, {
      name: "Mietrecht",
      shared: true,
      replace: true,
    });

    expect(error).toBeNull();
    expect(await stateOf(demo)).toEqual({ name: "Demo", demo_kind: null });
    expect(await stateOf(mine)).toEqual({ name: "Mietrecht", demo_kind: "shared" });
    const firstSees = await (await signedInClient(first)).from("notebooks").select("id");
    const secondSees = await (await signedInClient(second)).from("notebooks").select("id");
    // The first admin keeps the notebook and sees the new shared demo like every admin.
    expect(firstSees.data).toHaveLength(2);
    expect(firstSees.data).toEqual(expect.arrayContaining([{ id: demo }, { id: mine }]));
    expect(secondSees.data).toEqual([{ id: mine }]);
  });

  it("lets any admin switch the shared demo off, and the owner keeps the notebook", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seed(owner, "Demo", "shared");

    const { error } = await update(other, demo, { name: "Demo", shared: false });

    expect(error).toBeNull();
    expect(await stateOf(demo)).toEqual({ name: "Demo", demo_kind: null });
    const ownerSees = await (await signedInClient(owner)).from("notebooks").select("id");
    expect(ownerSees.data).toEqual([{ id: demo }]);
  });

  it("renames the shared demo of another admin and keeps it shared", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const demo = await seed(owner, "Demo", "shared");

    await update(other, demo, { name: "Demo 2", shared: true });

    expect(await stateOf(demo)).toEqual({ name: "Demo 2", demo_kind: "shared" });
  });

  it("renames an ordinary notebook without touching its kind", async () => {
    const adminUser = await createTestUser({ role: "admin" });
    const id = await seed(adminUser, "Alt");

    await update(adminUser, id, { name: "Neu", shared: false });

    expect(await stateOf(id)).toEqual({ name: "Neu", demo_kind: null });
  });

  it("does not make the notebook of another admin the demo", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const id = await seed(owner, "Privat");

    const { error } = await update(other, id, { shared: true });

    expect(error?.code).toBe(NOT_FOUND);
    expect(await stateOf(id)).toEqual({ name: "Privat", demo_kind: null });
  });

  it("does not make a copy the demo", async () => {
    const adminUser = await createTestUser({ role: "admin" });
    const id = await seed(adminUser, "Kopie", "copy");

    const { error } = await update(adminUser, id, { shared: true });

    expect(error?.code).toBe(NOT_ALLOWED);
    expect(await stateOf(id)).toEqual({ name: "Kopie", demo_kind: "copy" });
  });

  it("refuses an ordinary user", async () => {
    const user = await createTestUser();
    const id = await seed(user, "Mein Notebook");

    const { error } = await update(user, id, { shared: true });

    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
    expect(await stateOf(id)).toEqual({ name: "Mein Notebook", demo_kind: null });
  });

  it("finds no notebook that does not exist", async () => {
    const adminUser = await createTestUser({ role: "admin" });

    const { error } = await update(adminUser, crypto.randomUUID(), { shared: false });

    expect(error?.code).toBe(NOT_FOUND);
  });
});
