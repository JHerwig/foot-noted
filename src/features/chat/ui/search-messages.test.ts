import { describe, expect, it } from "vitest";
import type { SourceHit, SourceSearchResult } from "../application/search-notebook";
import { describeSourceResult, refusalMessage } from "./search-messages";

const hit = (pageNumber: number): SourceHit => ({ pageNumber, chunkIndex: 0, text: "", rank: 1 });
const base = { sourceId: "s", sourceName: "Skript" };

describe("describeSourceResult", () => {
  it("counts the hits and names the pages once, in order", () => {
    const result: SourceSearchResult = {
      ...base,
      status: "found",
      hits: [hit(7), hit(2), hit(7)],
    };

    expect(describeSourceResult(result)).toBe("3 Stellen gefunden (Seiten 2, 7)");
  });

  it("uses the singular for one hit", () => {
    expect(describeSourceResult({ ...base, status: "found", hits: [hit(4)] })).toBe(
      "1 Stelle gefunden (Seite 4)",
    );
  });

  it("says what happened to a source without hits", () => {
    expect(describeSourceResult({ ...base, status: "no-match" })).toBe("Keine passende Stelle");
    expect(describeSourceResult({ ...base, status: "not-ready", reason: "processing" })).toMatch(
      /Noch in Verarbeitung/,
    );
    expect(describeSourceResult({ ...base, status: "not-ready", reason: "failed" })).toMatch(
      /fehlgeschlagen/,
    );
    expect(describeSourceResult({ ...base, status: "failed" })).toMatch(/Suche .* fehlgeschlagen/);
  });
});

describe("refusalMessage", () => {
  it("has a message with a next step for every refusal", () => {
    for (const status of [
      "invalid-question",
      "no-sources",
      "not-configured",
      "unavailable",
    ] as const) {
      expect(refusalMessage(status).length).toBeGreaterThan(20);
    }
  });
});
