import { describe, expect, it, vi } from "vitest";
import { checkDatabase } from "./check-database";

describe("checkDatabase", () => {
  it("is ok when the ping succeeds", async () => {
    expect(await checkDatabase({ ping: vi.fn().mockResolvedValue(undefined) })).toEqual({
      status: "ok",
    });
  });

  it("is unavailable when the ping fails, without exposing the cause", async () => {
    const ping = vi.fn().mockRejectedValue(new Error("password authentication failed for user x"));

    const result = await checkDatabase({ ping });

    expect(result).toEqual({ status: "unavailable" });
    expect(JSON.stringify(result)).not.toContain("password");
  });
});
