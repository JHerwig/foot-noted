import { afterAll, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  type TestUser,
} from "@/test-support/supabase";
import type { StoredResult } from "../application/history";
import { createSupabaseHistoryReader, createSupabaseHistoryWriter } from "./supabase-chat-history";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const writer = createSupabaseHistoryWriter(admin);

const failed: StoredResult = {
  status: "provider-error",
  reason: "timeout",
  understood: "Frist",
  rewritten: true,
  sources: [],
};
const answered: StoredResult = {
  status: "no-answer",
  reason: "unconfirmed",
  understood: "Frist",
  rewritten: true,
  sources: [],
};

async function notebookOf(user: TestUser) {
  const { data, error } = await admin
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

describe("replacing the outcome of an exchange against a real Supabase", () => {
  it("swaps the outcome and keeps the question and its place", async () => {
    const user = await createTestUser();
    const notebookId = await notebookOf(user);
    await writer.append(notebookId, user.id, "Erste", failed);
    await writer.append(notebookId, user.id, "Zweite", failed);
    const reader = createSupabaseHistoryReader(await signedInSessionConfig(user));
    const [first] = await reader.list(notebookId);
    if (!first) throw new Error("no exchange");

    await writer.replace(first.id, notebookId, user.id, answered);

    const exchanges = await reader.list(notebookId);
    expect(exchanges.map((exchange) => [exchange.question, exchange.result.status])).toEqual([
      ["Erste", "no-answer"],
      ["Zweite", "provider-error"],
    ]);
  });

  it("does not replace the outcome in the notebook of somebody else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const notebookId = await notebookOf(owner);
    await writer.append(notebookId, owner.id, "Erste", failed);
    const reader = createSupabaseHistoryReader(await signedInSessionConfig(owner));
    const [first] = await reader.list(notebookId);
    if (!first) throw new Error("no exchange");

    await expect(writer.replace(first.id, notebookId, stranger.id, answered)).rejects.toThrow();

    expect((await reader.list(notebookId))[0]?.result.status).toBe("provider-error");
  });

  it("does not touch an exchange of another notebook of the same user", async () => {
    const user = await createTestUser();
    const first = await notebookOf(user);
    const second = await notebookOf(user);
    await writer.append(first, user.id, "Erste", failed);
    const reader = createSupabaseHistoryReader(await signedInSessionConfig(user));
    const [exchange] = await reader.list(first);
    if (!exchange) throw new Error("no exchange");

    await writer.replace(exchange.id, second, user.id, answered);

    expect((await reader.list(first))[0]?.result.status).toBe("provider-error");
  });
});
