import { describe, expect, it } from "vitest";
import { localDatabaseViolation } from "./local-database.mjs";

describe("localDatabaseViolation", () => {
  it.each(["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321"])(
    "accepts the local URL %s",
    (url) => {
      expect(localDatabaseViolation(url)).toBeUndefined();
    },
  );

  it("rejects a cloud host without echoing the URL", () => {
    const url = "https://user:secret@abcdef.supabase.co";
    const message = localDatabaseViolation(url);
    expect(message).toMatch(/local/i);
    expect(message).not.toContain("secret");
    expect(message).not.toContain("abcdef");
  });

  it("rejects a host that only starts like a local one", () => {
    expect(localDatabaseViolation("http://localhost.evil.example")).toBeDefined();
    expect(localDatabaseViolation("http://127.0.0.1.evil.example")).toBeDefined();
  });

  it.each([undefined, "", "not a url"])("rejects the missing or invalid URL %j", (url) => {
    expect(localDatabaseViolation(url)).toBeDefined();
  });
});
