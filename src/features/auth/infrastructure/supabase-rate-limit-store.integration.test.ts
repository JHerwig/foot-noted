import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { adminClient, anonymousClient } from "@/test-support/supabase";
import { createSupabaseRateLimitStore } from "./supabase-rate-limit-store";

const store = createSupabaseRateLimitStore(adminClient());
const MINUTE_MS = 60_000;
const usedKeys: string[] = [];

function newKey() {
  const key = `test:${randomUUID()}`;
  usedKeys.push(key);
  return key;
}

afterAll(async () => {
  await adminClient().from("rate_limit_hits").delete().in("key", usedKeys);
});

describe("rate limit store against a real Supabase", () => {
  it("counts hits of one key inside the window", async () => {
    const key = newKey();
    const now = new Date();

    await store.recordHit(key, new Date(now.getTime() - 2 * MINUTE_MS), 10 * MINUTE_MS);
    const hits = await store.recordHit(key, now, 10 * MINUTE_MS);

    expect(hits.map((hit) => hit.getTime())).toEqual([
      now.getTime() - 2 * MINUTE_MS,
      now.getTime(),
    ]);
  });

  it("leaves out hits that are older than the window", async () => {
    const key = newKey();
    const now = new Date();

    await store.recordHit(key, new Date(now.getTime() - 20 * MINUTE_MS), 10 * MINUTE_MS);
    const hits = await store.recordHit(key, now, 10 * MINUTE_MS);

    expect(hits).toHaveLength(1);
  });

  it("keeps keys apart", async () => {
    const first = newKey();
    const second = newKey();

    await store.recordHit(first, new Date(), MINUTE_MS);
    const hits = await store.recordHit(second, new Date(), MINUTE_MS);

    expect(hits).toHaveLength(1);
  });

  it("keeps counting across separate connections", async () => {
    const key = newKey();
    const otherInstance = createSupabaseRateLimitStore(adminClient());

    await store.recordHit(key, new Date(), MINUTE_MS);
    const hits = await otherInstance.recordHit(key, new Date(), MINUTE_MS);

    expect(hits).toHaveLength(2);
  });

  it("removes entries that are more than a day old", async () => {
    const oldKey = newKey();
    const now = new Date();
    await store.recordHit(oldKey, new Date(now.getTime() - 25 * 60 * MINUTE_MS), MINUTE_MS);

    await store.recordHit(newKey(), now, MINUTE_MS);

    const { data } = await adminClient().from("rate_limit_hits").select("key").eq("key", oldKey);
    expect(data).toEqual([]);
  });

  it("throws when the database refuses the call", async () => {
    const withoutPrivileges = createSupabaseRateLimitStore(anonymousClient());

    await expect(withoutPrivileges.recordHit(newKey(), new Date(), MINUTE_MS)).rejects.toThrow();
  });

  it("is not readable or writable through the Data API", async () => {
    const key = newKey();
    await store.recordHit(key, new Date(), MINUTE_MS);

    const read = await anonymousClient().from("rate_limit_hits").select("key").eq("key", key);
    const write = await anonymousClient()
      .from("rate_limit_hits")
      .insert({ key, hit_at: new Date() });

    expect(read.data ?? []).toEqual([]);
    expect(read.error ?? write.error).not.toBeNull();
    expect(write.error).not.toBeNull();
  });
});
