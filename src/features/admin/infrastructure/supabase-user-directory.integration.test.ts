import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseUserDirectory } from "./supabase-user-directory";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const directory = createSupabaseUserDirectory(admin);

async function overviewOf(userId: string) {
  return (await directory.list()).find((user) => user.id === userId);
}

describe("user directory against a real Supabase", () => {
  it("counts notebooks and the size of the sources of a user, without their names", async () => {
    const user = await createTestUser();
    const { data: notebook } = await admin
      .from("notebooks")
      .insert({ name: "Geheimer Name", owner_id: user.id })
      .select("id")
      .single();
    await admin.from("sources").insert([
      { notebook_id: notebook?.id, name: "a.pdf", storage_path: `${user.id}/a`, size_bytes: 100 },
      { notebook_id: notebook?.id, name: "b.pdf", storage_path: `${user.id}/b`, size_bytes: 250 },
    ]);

    const overview = await overviewOf(user.id);

    expect(overview).toMatchObject({
      username: user.username,
      role: "user",
      isProtected: false,
      operatorKeyApproved: false,
      notebookCount: 1,
      storageBytes: 350,
    });
    expect(JSON.stringify(await directory.list())).not.toContain("Geheimer Name");
  });

  it("gives and withdraws the approval and the protection", async () => {
    const user = await createTestUser();

    await directory.setOperatorKeyApproved(user.id, true);
    await directory.setProtected(user.id, true);
    expect(await overviewOf(user.id)).toMatchObject({
      operatorKeyApproved: true,
      isProtected: true,
    });

    await directory.setOperatorKeyApproved(user.id, false);
    await directory.setProtected(user.id, false);
    expect(await overviewOf(user.id)).toMatchObject({
      operatorKeyApproved: false,
      isProtected: false,
    });
  });

  it("deletes a user with their notebooks, and refuses a protected one", async () => {
    const user = await createTestUser();
    await admin.from("notebooks").insert({ name: "Weg", owner_id: user.id });
    const kept = await createTestUser();
    await directory.setProtected(kept.id, true);

    await directory.remove(user.id);
    await expect(directory.remove(kept.id)).rejects.toThrow();

    expect(await overviewOf(user.id)).toBeUndefined();
    expect(await overviewOf(kept.id)).toBeDefined();
    await directory.setProtected(kept.id, false);
  });
});
