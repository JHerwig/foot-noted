import { describe, expect, it } from "vitest";
import { wrapParagraph, writeTextPdf } from "./pdf-writer";

const CREATED = new Date(Date.UTC(2024, 5, 1, 8, 30, 15));

function asText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

describe("wrapParagraph", () => {
  it("breaks at word boundaries and keeps every word", () => {
    const lines = wrapParagraph("eins zwei drei vier fünf", 10);

    expect(lines).toEqual(["eins zwei", "drei vier", "fünf"]);
  });

  it("keeps a word that is longer than a line on a line of its own", () => {
    expect(wrapParagraph("kurz Donaudampfschifffahrt kurz", 8)).toEqual([
      "kurz",
      "Donaudampfschifffahrt",
      "kurz",
    ]);
  });

  it("gives no line for an empty paragraph", () => {
    expect(wrapParagraph("   ")).toEqual([]);
  });
});

describe("writeTextPdf", () => {
  it("writes a PDF with one page object per page and the creation date", () => {
    const pdf = asText(
      writeTextPdf({
        createdAt: CREATED,
        pages: [{ paragraphs: ["Erste Seite."] }, { paragraphs: ["Zweite Seite.", "Mehr Text."] }],
      }),
    );

    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/Count 2");
    expect(pdf).toContain("/CreationDate (D:20240601083015Z)");
    expect(pdf).toContain("(Erste Seite.) Tj");
    expect(pdf).toContain("(Mehr Text.) Tj");
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("escapes characters that have a meaning in a PDF string", () => {
    const pdf = asText(
      writeTextPdf({ createdAt: CREATED, pages: [{ paragraphs: ["a (b) \\ c"] }] }),
    );

    expect(pdf).toContain("(a \\(b\\) \\\\ c) Tj");
  });

  it("writes umlauts as single bytes", () => {
    const bytes = writeTextPdf({ createdAt: CREATED, pages: [{ paragraphs: ["Kündigung ß"] }] });

    expect(bytes).toContain(0xfc);
    expect(bytes).toContain(0xdf);
  });

  it("refuses a character outside Latin-1 instead of writing something else", () => {
    expect(() => writeTextPdf({ createdAt: CREATED, pages: [{ paragraphs: ["a – b"] }] })).toThrow(
      "not in Latin-1",
    );
  });
});
