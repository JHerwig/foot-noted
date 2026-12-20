import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { signedInSessionConfig } from "@/test-support/session";
import { notebookStorageUsage } from "../application/notebook-storage-usage";
import { getSourceSizes } from "../application/source-sizes";
import { getStorageUsage } from "../application/storage-usage";
import { createSupabaseSourceRepository } from "./supabase-source-repository";
import { createSupabaseSourceSizeReader } from "./supabase-source-size-reader";

afterAll(deleteCreatedUsers);

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

const LIMITS = { maxFileBytes: 1_000, maxUserStorageBytes: 10_000 };

async function notebookWithSources(user: TestUser, sizes: number[]) {
  const { data, error } = await adminClient()
    .from("notebooks")
    .insert({ name: "Test", owner_id: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const notebookId = data.id as string;
  const rows = sizes.map((sizeBytes, index) => ({
    notebook_id: notebookId,
    name: `Quelle ${index}.pdf`,
    storage_path: `${user.id}/${notebookId}/filler-${index}.pdf`,
    size_bytes: sizeBytes,
    status: "ready",
  }));
  if (rows.length > 0) {
    const inserted = await adminClient().from("sources").insert(rows);
    if (inserted.error) throw inserted.error;
  }
  return notebookId;
}

async function usageOf(user: TestUser, notebookId: string) {
  const sources = createSupabaseSourceRepository(adminClient());
  const sizes = createSupabaseSourceSizeReader(await signedInSessionConfig(user));
  const total = await getStorageUsage(user.id, { sources, limits: LIMITS });
  return notebookStorageUsage(total, await getSourceSizes(notebookId, { sizes }));
}

describe("storage shown for one notebook against a real Supabase", () => {
  it("counts only the open notebook and takes the other notebooks of the user off the limit", async () => {
    const user = await createTestUser();
    const full = await notebookWithSources(user, [1_000, 2_000]);
    const empty = await notebookWithSources(user, []);

    expect(await usageOf(user, empty)).toEqual({ status: "ok", usedBytes: 0, maxBytes: 7_000 });
    expect(await usageOf(user, full)).toEqual({
      status: "ok",
      usedBytes: 3_000,
      maxBytes: 10_000,
    });
  });

  it("does not count the notebooks of other users", async () => {
    const user = await createTestUser();
    const stranger = await createTestUser();
    const own = await notebookWithSources(user, [500]);
    await notebookWithSources(stranger, [9_000]);

    expect(await usageOf(user, own)).toEqual({ status: "ok", usedBytes: 500, maxBytes: 10_000 });
  });

  it("leaves no room when the other notebooks use up the quota", async () => {
    const user = await createTestUser();
    await notebookWithSources(user, [4_000, 4_000, 2_000]);
    const empty = await notebookWithSources(user, []);

    expect(await usageOf(user, empty)).toEqual({ status: "ok", usedBytes: 0, maxBytes: 0 });
  });
});
