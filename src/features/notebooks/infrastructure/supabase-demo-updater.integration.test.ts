import { afterAll, afterEach, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import { createSupabaseDemoUpdater } from "./supabase-demo-updater";

afterAll(deleteCreatedUsers);

const admin = adminClient();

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

async function updaterFor(user: TestUser) {
  return createSupabaseDemoUpdater(await signedInSessionConfig(user));
}

describe("the demo updater against a real Supabase", () => {
  it("renames the notebook and makes it the shared demo", async () => {
    const user = await createTestUser({ role: "admin" });
    const id = await seed(user, "Mietrecht");

    const outcome = await (
      await updaterFor(user)
    ).update({ notebookId: id, name: "Demo", shared: true, replace: false });

    expect(outcome).toBe("updated");
    const { data } = await admin.from("notebooks").select("name, demo_kind").eq("id", id).single();
    expect(data).toEqual({ name: "Demo", demo_kind: "shared" });
  });

  it("tells that another demo exists, that a copy is no demo and that users do not decide", async () => {
    const first = await createTestUser({ role: "admin" });
    const second = await createTestUser({ role: "admin" });
    const ordinary = await createTestUser();
    await seed(first, "Demo", "shared");
    const mine = await seed(second, "Mietrecht");
    const copy = await seed(second, "Kopie", "copy");
    const theirs = await seed(ordinary, "Mein Notebook");
    const update = async (user: TestUser, notebookId: string) =>
      (await updaterFor(user)).update({ notebookId, name: "X", shared: true, replace: false });

    expect(await update(second, mine)).toBe("demo-exists");
    expect(await update(second, copy)).toBe("copy");
    expect(await update(ordinary, theirs)).toBe("forbidden");
    expect(await update(second, crypto.randomUUID())).toBe("not-found");
  });
});
