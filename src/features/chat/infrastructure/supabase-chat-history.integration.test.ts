import { afterAll, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
  type TestUser,
} from "@/test-support/supabase";
import type { SupabaseSessionConfig } from "@/features/auth";
import type { StoredResult } from "../application/history";
import { createSupabaseHistoryReader, createSupabaseHistoryWriter } from "./supabase-chat-history";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const writer = createSupabaseHistoryWriter(admin);

const result: StoredResult = {
  status: "answered",
  understood: "Kündigungsfrist",
  rewritten: true,
  sources: [{ sourceId: "s", sourceName: "Vertrag", status: "no-match" }],
  answers: [
    {
      text: "Drei Monate.",
      citations: [{ sourceId: "s", sourceName: "Vertrag", pageNumber: 2, quote: "drei Monate" }],
    },
  ],
};

const sessions = new Map<string, SupabaseSessionConfig>();
async function sessionOf(user: TestUser) {
  const config = sessions.get(user.id) ?? (await signedInSessionConfig(user));
  sessions.set(user.id, config);
  return config;
}

async function notebookOf(user: TestUser) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

describe("the chat history against a real Supabase", () => {
  it("keeps the exchanges of a notebook in order and reads them back as the user", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await writer.append(notebookId, user.id, "Erste Frage", result);
    await writer.append(notebookId, user.id, "Zweite Frage", { ...result, understood: "Zwei" });

    const exchanges = await createSupabaseHistoryReader(await sessionOf(user)).list(notebookId);

    expect(exchanges.map((exchange) => exchange.question)).toEqual(["Erste Frage", "Zweite Frage"]);
    expect(exchanges[0]?.result).toEqual(result);
  });

  it("does not show the history of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner);
    await writer.append(notebookId, owner.id, "Privat", result);

    const exchanges = await createSupabaseHistoryReader(await sessionOf(stranger)).list(notebookId);

    expect(exchanges).toEqual([]);
  });

  it("does not write to or clear the notebook of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner);
    await writer.append(notebookId, owner.id, "Bleibt", result);

    await expect(writer.append(notebookId, stranger.id, "Fremd", result)).rejects.toThrow();
    await expect(writer.clear(notebookId, stranger.id)).rejects.toThrow();

    const exchanges = await createSupabaseHistoryReader(await sessionOf(owner)).list(notebookId);
    expect(exchanges.map((exchange) => exchange.question)).toEqual(["Bleibt"]);
  });

  it("clears only the history of the notebook that was named", async () => {
    const user = await createTestUser();
    const first = await notebookOf(user);
    const second = await notebookOf(user);
    await writer.append(first, user.id, "Weg", result);
    await writer.append(second, user.id, "Bleibt", result);

    await writer.clear(first, user.id);

    const reader = createSupabaseHistoryReader(await sessionOf(user));
    expect(await reader.list(first)).toEqual([]);
    expect((await reader.list(second)).map((exchange) => exchange.question)).toEqual(["Bleibt"]);
  });

  it("leaves out a row whose result does not fit the stored shape", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await admin
      .from("chat_exchanges")
      .insert({ notebook_id: notebookId, question: "Alt", result: { status: "old-format" } });
    await writer.append(notebookId, user.id, "Neu", result);

    const exchanges = await createSupabaseHistoryReader(await sessionOf(user)).list(notebookId);

    expect(exchanges.map((exchange) => exchange.question)).toEqual(["Neu"]);
  });

  it("cannot be written or cleared through the Data API", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await writer.append(notebookId, user.id, "Echt", result);
    const client = await signedInClient(user);

    const insert = await client
      .from("chat_exchanges")
      .insert({ notebook_id: notebookId, question: "Gefälscht", result });
    const remove = await client.from("chat_exchanges").delete().eq("notebook_id", notebookId);

    expect(insert.error).not.toBeNull();
    expect(remove.error).not.toBeNull();
    const rows = await createSupabaseHistoryReader(await sessionOf(user)).list(notebookId);
    expect(rows).toHaveLength(1);
  });

  it("is removed with its notebook", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await writer.append(notebookId, user.id, "Weg", result);

    await admin.from("notebooks").delete().eq("id", notebookId);

    const { count } = await admin
      .from("chat_exchanges")
      .select("*", { count: "exact", head: true })
      .eq("notebook_id", notebookId);
    expect(count).toBe(0);
  });
});
