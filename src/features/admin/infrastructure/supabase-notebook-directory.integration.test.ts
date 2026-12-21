import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseNotebookDirectory } from "./supabase-notebook-directory";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const directory = createSupabaseNotebookDirectory(admin);

async function addNotebook(ownerId: string, name: string): Promise<string> {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name, owner_id: ownerId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

describe("notebook directory against a real Supabase", () => {
  it("counts sources, sums their size and finds the last question, without any name", async () => {
    const user = await createTestUser();
    const first = await addNotebook(user.id, "Geheimer Name");
    const second = await addNotebook(user.id, "Noch geheimer");
    await admin.from("sources").insert([
      {
        notebook_id: first,
        name: "Vertrauliches.pdf",
        storage_path: `${user.id}/a`,
        size_bytes: 100,
      },
      { notebook_id: first, name: "b.pdf", storage_path: `${user.id}/b`, size_bytes: 250 },
    ]);
    await admin.from("chat_exchanges").insert([
      { notebook_id: first, question: "Alt", result: {}, created_at: "2026-01-01T10:00:00Z" },
      {
        notebook_id: first,
        question: "Geheime Frage",
        result: {},
        created_at: "2026-03-01T10:00:00Z",
      },
    ]);

    const notebooks = await directory.listNotebooks(user.id);

    expect(notebooks).toEqual([
      {
        id: first,
        number: 1,
        sourceCount: 2,
        storageBytes: 350,
        lastQuestionAt: new Date("2026-03-01T10:00:00Z"),
      },
      { id: second, number: 2, sourceCount: 0, storageBytes: 0, lastQuestionAt: null },
    ]);
    const text = JSON.stringify(notebooks);
    for (const secret of ["Geheimer Name", "Noch geheimer", "Vertrauliches", "Geheime Frage"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("returns nothing for a user without notebooks and ignores the notebooks of others", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    await addNotebook(other.id, "Fremd");

    expect(await directory.listNotebooks(user.id)).toEqual([]);
  });

  it("names the owner of a notebook and knows no owner for a missing one", async () => {
    const user = await createTestUser();
    const notebook = await addNotebook(user.id, "Eins");

    expect(await directory.notebookOwner(notebook)).toBe(user.id);
    expect(await directory.notebookOwner("99999999-9999-4999-8999-999999999999")).toBeNull();
  });

  it("removes a notebook with its sources and history, and no other notebook", async () => {
    const user = await createTestUser();
    const gone = await addNotebook(user.id, "Weg");
    const kept = await addNotebook(user.id, "Bleibt");
    await admin
      .from("sources")
      .insert({ notebook_id: gone, name: "a.pdf", storage_path: `${user.id}/a`, size_bytes: 1 });
    await admin.from("chat_exchanges").insert({ notebook_id: gone, question: "Q", result: {} });

    await directory.removeNotebook(gone);

    expect((await directory.listNotebooks(user.id)).map((notebook) => notebook.id)).toEqual([kept]);
    const { data: sources } = await admin.from("sources").select("id").eq("notebook_id", gone);
    const { data: exchanges } = await admin
      .from("chat_exchanges")
      .select("id")
      .eq("notebook_id", gone);
    expect(sources).toEqual([]);
    expect(exchanges).toEqual([]);
  });
});
