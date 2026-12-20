import { describe, expect, it } from "vitest";
import { isRetryable } from "./failure-reason";

describe("isRetryable", () => {
  it("offers a new run when the cause may be temporary", () => {
    expect(isRetryable("timeout")).toBe(true);
    expect(isRetryable("unknown")).toBe(true);
  });

  it("offers no new run for a PDF that fails the same way again", () => {
    for (const reason of ["corrupt", "encrypted", "too-many-pages", "memory", "scanned-no-ocr"]) {
      expect(isRetryable(reason)).toBe(false);
    }
  });

  it("treats a missing or unknown reason as unknown and retryable", () => {
    expect(isRetryable(null)).toBe(true);
    expect(isRetryable("something-new")).toBe(true);
  });
});
