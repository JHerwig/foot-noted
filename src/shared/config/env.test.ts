import { describe, expect, it } from "vitest";
import { EnvValidationError, parseClientEnv, parseServerEnv } from "./env";

const valid = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "publishable-key",
  SUPABASE_SECRET_KEY: "secret-key",
  DATABASE_URL: "postgresql://user:password@127.0.0.1:54322/postgres",
};

describe("parseServerEnv", () => {
  it("returns the typed values when everything is valid", () => {
    expect(parseServerEnv(valid)).toEqual(valid);
  });

  it("drops variables that are not part of the schema", () => {
    expect(parseServerEnv({ ...valid, UNRELATED: "x" })).toEqual(valid);
  });

  it.each(Object.keys(valid))("names %s when it is missing", (name) => {
    expect(() => parseServerEnv({ ...valid, [name]: undefined })).toThrow(name);
  });

  it.each(Object.keys(valid))("names %s when it is empty", (name) => {
    expect(() => parseServerEnv({ ...valid, [name]: "  " })).toThrow(name);
  });

  it.each([
    ["SUPABASE_URL", "not-a-url"],
    ["SUPABASE_URL", "ftp://example.test"],
    ["DATABASE_URL", "https://example.test/db"],
  ])("rejects %s with value %s", (name, value) => {
    expect(() => parseServerEnv({ ...valid, [name]: value })).toThrow(EnvValidationError);
  });

  it("never includes the value in the message", () => {
    const leaked = "mysql://admin:hunter2@example.test/db";

    expect(() => parseServerEnv({ ...valid, DATABASE_URL: leaked })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("hunter2") }),
    );
  });

  it("names all invalid variables at once", () => {
    expect(() => parseServerEnv({})).toThrow(/SUPABASE_URL[\s\S]*DATABASE_URL/);
  });
});

describe("parseClientEnv", () => {
  it("exposes no server variables", () => {
    expect(parseClientEnv(valid)).toEqual({});
  });
});
