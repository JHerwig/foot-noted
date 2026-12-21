import { describe, expect, it } from "vitest";
import { formatBytes } from "./format-bytes";

describe("formatBytes", () => {
  it("writes small sizes in bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
  });

  it("scales up and uses a decimal comma below ten", () => {
    expect(formatBytes(1536)).toBe("1,5 KB");
    expect(formatBytes(20 * 1024 * 1024)).toBe("20 MB");
    expect(formatBytes(3.25 * 1024 * 1024 * 1024)).toBe("3,3 GB");
  });

  it("stays in gigabytes for very large sizes", () => {
    expect(formatBytes(5000 * 1024 ** 3)).toBe("5000 GB");
  });
});
