import { describe, expect, it } from "vitest";
import {
  SOURCE_NAME_MAX_LENGTH,
  checkFileSize,
  displayNameFor,
  hasPdfSignature,
  megabytesToBytes,
} from "./source-file";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("displayNameFor", () => {
  it("keeps an ordinary name", () => {
    expect(displayNameFor("Mietvertrag 2026.pdf")).toBe("Mietvertrag 2026.pdf");
  });

  it("drops any directory part, whatever the separator", () => {
    expect(displayNameFor("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(displayNameFor("C:\\Users\\max\\scan.pdf")).toBe("scan.pdf");
  });

  it("removes control characters and collapses spaces", () => {
    expect(displayNameFor("  a\u0000b\n\tc   d.pdf ")).toBe("abc d.pdf");
  });

  it("shortens very long names but keeps the extension", () => {
    const name = displayNameFor(`${"a".repeat(300)}.pdf`);

    expect(name).toHaveLength(SOURCE_NAME_MAX_LENGTH);
    expect(name.endsWith(".pdf")).toBe(true);
  });

  it("falls back to a generic name when nothing usable is left", () => {
    expect(displayNameFor("")).toBe("Dokument.pdf");
    expect(displayNameFor("///")).toBe("Dokument.pdf");
    expect(displayNameFor("\u0000\u0001")).toBe("Dokument.pdf");
  });
});

describe("hasPdfSignature", () => {
  it("accepts a file that starts with %PDF-", () => {
    expect(hasPdfSignature(bytes("%PDF-1.7\n%âãÏÓ"))).toBe(true);
  });

  it("rejects other content, whatever the file name says", () => {
    expect(hasPdfSignature(bytes("<html>%PDF-</html>"))).toBe(false);
    expect(hasPdfSignature(bytes("PK\u0003\u0004"))).toBe(false);
  });

  it("rejects empty and too short input", () => {
    expect(hasPdfSignature(new Uint8Array())).toBe(false);
    expect(hasPdfSignature(bytes("%PDF"))).toBe(false);
  });
});

describe("checkFileSize", () => {
  const maxBytes = 1000;

  it("accepts sizes up to the limit", () => {
    expect(checkFileSize(1, maxBytes)).toEqual({ ok: true });
    expect(checkFileSize(maxBytes, maxBytes)).toEqual({ ok: true });
  });

  it("rejects empty files and files above the limit", () => {
    expect(checkFileSize(0, maxBytes)).toEqual({ ok: false, reason: "empty" });
    expect(checkFileSize(maxBytes + 1, maxBytes)).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects sizes that are not whole numbers", () => {
    expect(checkFileSize(Number.NaN, maxBytes)).toEqual({ ok: false, reason: "empty" });
    expect(checkFileSize(12.5, maxBytes)).toEqual({ ok: false, reason: "empty" });
  });
});

describe("megabytesToBytes", () => {
  it("counts binary megabytes", () => {
    expect(megabytesToBytes(20)).toBe(20 * 1024 * 1024);
  });
});
