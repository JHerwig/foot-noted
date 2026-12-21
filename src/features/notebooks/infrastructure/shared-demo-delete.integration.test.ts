import { afterAll, afterEach, describe, expect, it } from "vitest";
import { listNotebookFiles, removeFiles } from "@/features/sources/application/notebook-files";
import {
  createSupabaseFileRemover,
  createSupabaseNotebookFiles,
} from "@/features/sources/infrastructure/supabase-notebook-files";
import { makePdf } from "@/test-support/pdf";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import { actingOwnerForNotebook } from "../application/acting-owner";
import { createSupabaseNotebookOwnerLookup } from "./supabase-notebook-owner";
import { createSupabaseNotebookRepository } from "./supabase-notebook-repository";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const owners = createSupabaseNotebookOwnerLookup(admin);

afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().not("demo_kind", "is", null);
  if (error) throw error;
});

async function seedNotebook(owner: TestUser, demoKind: "shared" | "copy" | null) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Demo", owner_id: owner.id, demo_kind: demoKind })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function seedSource(owner: TestUser, notebookId: string) {
  const path = `${owner.id}/${notebookId}/${crypto.randomUUID()}.pdf`;
  const upload = await admin.storage
    .from("sources")
    .upload(path, Buffer.from(makePdf(["Text"])), { contentType: "application/pdf" });
  if (upload.error) throw upload.error;
  const { error } = await admin.from("sources").insert({
    notebook_id: notebookId,
    name: "a.pdf",
    storage_path: path,
    size_bytes: 400,
    status: "ready",
  });
  if (error) throw error;
  return path;
}

async function fileExists(path: string) {
  const { data } = await admin.storage.from("sources").download(path);
  return data !== null;
}

// What the action does for a signed-in user: list the files of the notebook for the acting owner,
// delete as the signed-in user, remove the files.
async function deleteAs(user: TestUser, role: "admin" | "user", notebookId: string) {
  const ownerId = await actingOwnerForNotebook({ id: user.id, role }, notebookId, { owners });
  const files = await listNotebookFiles(notebookId, {
    ownerId,
    files: createSupabaseNotebookFiles(admin),
  });
  const notebooks = createSupabaseNotebookRepository(await signedInSessionConfig(user));
  const deleted = await notebooks.remove(notebookId);
  if (deleted && files.status === "ok") {
    await removeFiles(files.paths, createSupabaseFileRemover(admin));
  }
  return deleted;
}

describe("deleting the shared demo", () => {
  it("lets another admin delete it, with its sources, files, index and history", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const notebookId = await seedNotebook(owner, "shared");
    const path = await seedSource(owner, notebookId);
    await admin
      .from("chat_exchanges")
      .insert({ notebook_id: notebookId, question: "Frage?", result: {} });

    const deleted = await deleteAs(other, "admin", notebookId);

    expect(deleted).toBe(true);
    const rows = async (table: string, column: string) =>
      (await admin.from(table).select("*").eq(column, notebookId)).data;
    expect(await rows("notebooks", "id")).toEqual([]);
    expect(await rows("sources", "notebook_id")).toEqual([]);
    expect(await rows("chat_exchanges", "notebook_id")).toEqual([]);
    expect(await fileExists(path)).toBe(false);
  });

  it("leaves the copy of a user as it was", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const demoId = await seedNotebook(owner, "shared");
    await seedSource(owner, demoId);
    const copyId = await seedNotebook(user, "copy");
    const copyPath = await seedSource(user, copyId);

    await deleteAs(other, "admin", demoId);

    expect((await admin.from("notebooks").select("id").eq("id", copyId)).data).toHaveLength(1);
    expect((await admin.from("sources").select("id").eq("notebook_id", copyId)).data).toHaveLength(
      1,
    );
    expect(await fileExists(copyPath)).toBe(true);
  });

  it("does not let an ordinary user delete it, and keeps its files", async () => {
    const owner = await createTestUser({ role: "admin" });
    const user = await createTestUser();
    const notebookId = await seedNotebook(owner, "shared");
    const path = await seedSource(owner, notebookId);

    const deleted = await deleteAs(user, "user", notebookId);

    expect(deleted).toBe(false);
    expect((await admin.from("notebooks").select("id").eq("id", notebookId)).data).toHaveLength(1);
    expect(await fileExists(path)).toBe(true);
  });

  it("does not let an admin delete the private notebook of another admin or the copy of a user", async () => {
    const owner = await createTestUser({ role: "admin" });
    const other = await createTestUser({ role: "admin" });
    const privateId = await seedNotebook(owner, null);
    const copyId = await seedNotebook(owner, "copy");

    expect(await deleteAs(other, "admin", privateId)).toBe(false);
    expect(await deleteAs(other, "admin", copyId)).toBe(false);
    expect(
      (await admin.from("notebooks").select("id").in("id", [privateId, copyId])).data,
    ).toHaveLength(2);
  });
});
