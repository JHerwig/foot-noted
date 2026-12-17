import { describe, expect, it } from "vitest";
import { CHUNK_OVERLAP_MAX_CHARS, CHUNK_TARGET_CHARS, chunkPages } from "./chunking";

const sentence = (n: number) => `Dies ist der Satz Nummer ${n} mit etwas Text darin.`;
const sentences = (count: number) => Array.from({ length: count }, (_, i) => sentence(i)).join(" ");

describe("chunkPages", () => {
  it("makes one chunk of a short page", () => {
    expect(chunkPages([{ pageNumber: 3, text: "Ein kurzer Text." }])).toEqual([
      { pageNumber: 3, chunkIndex: 0, text: "Ein kurzer Text." },
    ]);
  });

  it("gives pages without text no chunk", () => {
    const chunks = chunkPages([
      { pageNumber: 1, text: "" },
      { pageNumber: 2, text: " \n\t " },
      { pageNumber: 3, text: "Inhalt." },
    ]);

    expect(chunks).toEqual([{ pageNumber: 3, chunkIndex: 0, text: "Inhalt." }]);
  });

  it("never lets a chunk reach over a page boundary", () => {
    const chunks = chunkPages([
      { pageNumber: 1, text: "Ende der ersten Seite" },
      { pageNumber: 2, text: "Anfang der zweiten Seite" },
    ]);

    expect(chunks.map((chunk) => [chunk.pageNumber, chunk.text])).toEqual([
      [1, "Ende der ersten Seite"],
      [2, "Anfang der zweiten Seite"],
    ]);
  });

  it("numbers the chunks of the whole source in order", () => {
    const chunks = chunkPages([
      { pageNumber: 1, text: sentences(60) },
      { pageNumber: 2, text: "Kurz." },
    ]);

    expect(chunks.map((chunk) => chunk.chunkIndex)).toEqual(chunks.map((_, index) => index));
    expect(chunks.length).toBeGreaterThan(2);
  });

  it("keeps chunks near the target size", () => {
    const chunks = chunkPages([{ pageNumber: 1, text: sentences(200) }]);

    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(CHUNK_TARGET_CHARS);
    }
  });

  it("repeats the last sentence at the start of the next chunk", () => {
    const [first, second] = chunkPages([{ pageNumber: 1, text: sentences(100) }]);
    const lastOfFirst = first?.text.split(". ").at(-1);

    expect(lastOfFirst && second?.text.startsWith(lastOfFirst)).toBe(true);
  });

  it("does not repeat a sentence that is longer than the overlap", () => {
    const long = `${"Lang ".repeat(CHUNK_OVERLAP_MAX_CHARS)}endet hier.`;
    const chunks = chunkPages([
      { pageNumber: 1, text: `${sentences(30)} ${long} ${sentences(30)}` },
    ]);

    const holders = chunks.filter((chunk) => chunk.text.includes("endet hier."));
    expect(holders).toHaveLength(1);
  });

  it("splits a paragraph without sentence ends into chunks that fit", () => {
    const words = Array.from({ length: 1000 }, (_, i) => `wort${i}`).join(" ");

    const chunks = chunkPages([{ pageNumber: 1, text: words }]);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.text.length).toBeLessThanOrEqual(CHUNK_TARGET_CHARS);
    expect(chunks.map((chunk) => chunk.text).join(" ")).toContain("wort999");
  });

  it("cuts a single word that is longer than a chunk", () => {
    const chunks = chunkPages([{ pageNumber: 1, text: "x".repeat(CHUNK_TARGET_CHARS * 2 + 5) }]);

    expect(chunks).toHaveLength(3);
    expect(chunks[2]?.text).toBe("xxxxx");
  });

  it("keeps umlauts and collapses line breaks into spaces", () => {
    const [chunk] = chunkPages([{ pageNumber: 1, text: "Größe\nund   Ärger.\n\nÜbung" }]);

    expect(chunk?.text).toBe("Größe und Ärger. Übung");
  });
});
