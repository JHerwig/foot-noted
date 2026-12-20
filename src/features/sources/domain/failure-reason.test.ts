import { describe, expect, it } from "vitest";
import { FAILURE_REASONS } from "./failure-reason";

// The values are stored as text in the database, so renaming one breaks existing rows.
describe("FAILURE_REASONS", () => {
  it("lists the reasons that are stored", () => {
    expect([...FAILURE_REASONS]).toEqual([
      "corrupt",
      "encrypted",
      "too-many-pages",
      "timeout",
      "memory",
      "scanned-no-ocr",
      "unknown",
    ]);
  });
});
