import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseTokenPool } from "./supabase-token-pool";

const admin = adminClient();
const pool = createSupabaseTokenPool(admin);
let original: { token_limit: number; window_seconds: number } | null = null;

beforeAll(async () => {
  const { data } = await admin.from("operator_token_pool").select("*").single();
  original = data;
});

afterAll(async () => {
  if (original) {
    await admin
      .from("operator_token_pool")
      .update({ ...original, used_tokens: 0, window_started_at: new Date().toISOString() })
      .eq("id", true);
  }
  await deleteCreatedUsers();
});

describe("token pool against a real Supabase", () => {
  it("counts tokens and reports the limit and the window", async () => {
    await pool.configure({ tokenLimit: 500, windowSeconds: 3600 });
    const start = await pool.status();

    const after = await pool.add(120);

    expect(after.tokenLimit).toBe(500);
    expect(after.windowSeconds).toBe(3600);
    expect(after.usedTokens).toBe(start.usedTokens + 120);
  });

  it("does not count a negative number of tokens", async () => {
    const before = await pool.status();

    expect((await pool.add(-50)).usedTokens).toBe(before.usedTokens);
  });

  it("is free again once the window is over", async () => {
    await pool.configure({ tokenLimit: 500, windowSeconds: 60 });
    await admin
      .from("operator_token_pool")
      .update({
        used_tokens: 499,
        window_started_at: new Date(Date.now() - 120_000).toISOString(),
      })
      .eq("id", true);

    const status = await pool.status();

    expect(status.usedTokens).toBe(0);
    expect(Date.now() - status.windowStartedAt.getTime()).toBeLessThan(60_000);
  });

  it("refuses a limit or a window outside of what is allowed", async () => {
    await expect(pool.configure({ tokenLimit: 0, windowSeconds: 3600 })).rejects.toThrow();
    await expect(pool.configure({ tokenLimit: 10, windowSeconds: 5 })).rejects.toThrow();
  });

  it("cannot be read or changed by a user through the Data API", async () => {
    const user = await createTestUser();
    const client = createSessionClient(await signedInSessionConfig(user));

    const read = await client.from("operator_token_pool").select("*");
    const write = await client.rpc("pool_add_tokens", { tokens: 5 });
    const change = await client
      .from("operator_token_pool")
      .update({ token_limit: 1 })
      .eq("id", true);

    expect(read.data ?? []).toEqual([]);
    expect(write.error).not.toBeNull();
    expect(change.data ?? []).toEqual([]);
    expect((await pool.status()).tokenLimit).not.toBe(1);
  });
});
