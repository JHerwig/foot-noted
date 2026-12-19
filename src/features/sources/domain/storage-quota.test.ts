import { describe, expect, it } from "vitest";
import { formatMegabytes } from "@/shared/lib/megabytes";
import { quotaShortfallBytes } from "./storage-quota";

const MB = 1024 * 1024;

describe("quotaShortfallBytes", () => {
  it("is zero when the file fits exactly", () => {
    expect(quotaShortfallBytes(90 * MB, 10 * MB, 100 * MB)).toBe(0);
  });

  it("is one byte when the file is one byte too large", () => {
    expect(quotaShortfallBytes(90 * MB, 10 * MB + 1, 100 * MB)).toBe(1);
  });

  it("is the whole file when nothing is free", () => {
    expect(quotaShortfallBytes(100 * MB, 5 * MB, 100 * MB)).toBe(5 * MB);
  });

  it("names how much is missing", () => {
    expect(quotaShortfallBytes(90 * MB, 15 * MB, 100 * MB)).toBe(5 * MB);
  });
});

describe("formatMegabytes", () => {
  it("shows whole megabytes without decimals", () => {
    expect(formatMegabytes(100 * MB)).toBe("100");
  });

  it("shows one decimal for fractions", () => {
    expect(formatMegabytes(1.5 * MB)).toBe("1,5");
  });

  it("shows 0 when nothing is used", () => {
    expect(formatMegabytes(0)).toBe("0");
  });

  it("never shows 0 for a file that exists", () => {
    expect(formatMegabytes(1)).toBe("0,1");
  });
});
