import { afterAll, describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { uploadPdfAsSource } from "@/test-support/sources";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseSourceFileCopier } from "./supabase-source-file-copier";

afterAll(deleteCreatedUsers);

const admin = adminClient();
const copier = createSupabaseSourceFileCopier(admin);

async function pathOf(sourceId: string) {
  const { data, error } = await admin
    .from("sources")
    .select("storage_path")
    .eq("id", sourceId)
    .single();
  if (error) throw error;
  return data.storage_path as string;
}

async function exists(path: string) {
  const { data } = await admin.storage.from("sources").download(path);
  return data !== null;
}

describe("the file copier against a real Supabase", () => {
  it("copies files to new paths and leaves the originals", async () => {
    const owner = await createTestUser();
    const from = await pathOf(await uploadPdfAsSource(owner.id, makePdf(["Eins"])));
    const to = `${owner.id}/${crypto.randomUUID()}/copy.pdf`;

    await copier.copy([{ from, to }]);

    expect(await exists(from)).toBe(true);
    const copy = await admin.storage.from("sources").download(to);
    const original = await admin.storage.from("sources").download(from);
    expect(await copy.data!.arrayBuffer()).toEqual(await original.data!.arrayBuffer());
  });

  it("fails for a file that is not there", async () => {
    const owner = await createTestUser();

    await expect(
      copier.copy([{ from: `${owner.id}/missing.pdf`, to: `${owner.id}/target.pdf` }]),
    ).rejects.toThrow();
  });

  it("removes the files it is told to, and ignores one that is gone", async () => {
    const owner = await createTestUser();
    const path = await pathOf(await uploadPdfAsSource(owner.id, makePdf(["Eins"])));

    await copier.removeAll([path, `${owner.id}/gone.pdf`]);

    expect(await exists(path)).toBe(false);
  });
});
