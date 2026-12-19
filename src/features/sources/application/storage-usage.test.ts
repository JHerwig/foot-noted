import { describe, expect, it, vi } from "vitest";
import { getStorageUsage } from "./storage-usage";

const limits = { maxFileBytes: 1000, maxUserStorageBytes: 5000 };

describe("getStorageUsage", () => {
  it("reports what the user occupies and what the quota is", async () => {
    const sources = { usedBytes: vi.fn().mockResolvedValue(1234) };

    expect(await getStorageUsage("owner", { sources, limits })).toEqual({
      status: "ok",
      usedBytes: 1234,
      maxBytes: 5000,
    });
    expect(sources.usedBytes).toHaveBeenCalledWith("owner");
  });

  it("is unavailable when the database cannot be read", async () => {
    const sources = { usedBytes: vi.fn().mockRejectedValue(new Error("down")) };

    expect(await getStorageUsage("owner", { sources, limits })).toEqual({ status: "unavailable" });
  });
});
