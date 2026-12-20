import { describe, expect, it } from "vitest";
import {
  HISTORY_CONTEXT_EXCHANGES,
  clearHistory,
  contextOf,
  forDisplay,
  isStorable,
  loadHistory,
  storedResultSchema,
  type Exchange,
  type StoredResult,
} from "./history";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const OWNER = "11111111-1111-4111-8111-111111111111";

const noAnswer: StoredResult = {
  status: "no-answer",
  reason: "unconfirmed",
  understood: "Frist",
  rewritten: true,
  sources: [
    {
      sourceId: "s",
      sourceName: "Skript",
      status: "found",
      hits: [{ pageNumber: 2, chunkIndex: 0, text: "Langer Text der Textstelle", rank: 1 }],
    },
    { sourceId: "t", sourceName: "Leer", status: "no-match" },
  ],
};

const exchange = (question: string): Exchange => ({
  id: question,
  question,
  result: { ...noAnswer, understood: `${question}!` },
});

describe("storedResultSchema", () => {
  it("accepts every result a history keeps", () => {
    const answered: StoredResult = {
      status: "answered",
      understood: "Frist",
      rewritten: false,
      sources: [{ sourceId: "s", sourceName: "S", status: "not-ready", reason: "processing" }],
      answers: [
        {
          text: "Drei Monate.",
          citations: [{ sourceId: "s", sourceName: "S", pageNumber: 1, quote: "drei Monate" }],
        },
      ],
    };
    const failed: StoredResult = {
      status: "provider-error",
      reason: "timeout",
      understood: "x",
      rewritten: true,
      sources: [{ sourceId: "s", sourceName: "S", status: "failed" }],
    };

    for (const result of [answered, noAnswer, failed]) {
      expect(storedResultSchema.parse(JSON.parse(JSON.stringify(result)))).toEqual(result);
    }
  });

  it("rejects a result of another shape", () => {
    expect(storedResultSchema.safeParse({ status: "answered" }).success).toBe(false);
    expect(storedResultSchema.safeParse({ status: "no-sources" }).success).toBe(false);
    expect(storedResultSchema.safeParse(null).success).toBe(false);
  });
});

describe("isStorable", () => {
  it("keeps answers, empty results and provider errors but not refusals", () => {
    expect(isStorable(noAnswer)).toBe(true);
    expect(isStorable({ ...noAnswer, status: "provider-error", reason: "timeout" })).toBe(true);
    for (const status of [
      "invalid-question",
      "no-sources",
      "not-configured",
      "unavailable",
    ] as const) {
      expect(isStorable({ status })).toBe(false);
    }
  });
});

describe("forDisplay", () => {
  it("blanks the texts of the hits and keeps their pages", () => {
    const [found, other] = forDisplay(noAnswer).sources;

    expect(found).toMatchObject({ status: "found", hits: [{ pageNumber: 2, text: "" }] });
    expect(other).toEqual({ sourceId: "t", sourceName: "Leer", status: "no-match" });
  });
});

describe("contextOf", () => {
  it("passes on the question and how it was understood, newest last", () => {
    expect(contextOf([exchange("a"), exchange("b")])).toEqual([
      { question: "a", understood: "a!" },
      { question: "b", understood: "b!" },
    ]);
  });

  it("keeps only the latest exchanges", () => {
    const many = Array.from({ length: HISTORY_CONTEXT_EXCHANGES + 3 }, (_, i) => exchange(`q${i}`));

    const context = contextOf(many);

    expect(context).toHaveLength(HISTORY_CONTEXT_EXCHANGES);
    expect(context.at(-1)?.question).toBe(`q${HISTORY_CONTEXT_EXCHANGES + 2}`);
  });
});

describe("loadHistory", () => {
  it("returns the exchanges of the notebook", async () => {
    const history = { list: () => Promise.resolve([exchange("a")]) };

    expect(await loadHistory(NOTEBOOK_ID, { history })).toEqual({
      status: "ok",
      exchanges: [exchange("a")],
    });
  });

  it("returns nothing for an id that is not a UUID, without asking", async () => {
    const history = { list: () => Promise.reject(new Error("must not be asked")) };

    expect(await loadHistory("nope", { history })).toEqual({ status: "ok", exchanges: [] });
  });

  it("reports an unreachable database", async () => {
    const history = { list: () => Promise.reject(new Error("db")) };

    expect(await loadHistory(NOTEBOOK_ID, { history })).toEqual({ status: "unavailable" });
  });
});

describe("clearHistory", () => {
  it("clears the history of the notebook of the owner", async () => {
    const cleared: string[][] = [];
    const history = {
      clear(notebookId: string, ownerId: string) {
        cleared.push([notebookId, ownerId]);
        return Promise.resolve();
      },
    };

    expect(await clearHistory(NOTEBOOK_ID, OWNER, { history })).toBe("cleared");
    expect(cleared).toEqual([[NOTEBOOK_ID, OWNER]]);
  });

  it("does nothing for an id that is not a UUID", async () => {
    const history = { clear: () => Promise.reject(new Error("must not be called")) };

    expect(await clearHistory("nope", OWNER, { history })).toBe("cleared");
  });

  it("reports a failure", async () => {
    const history = { clear: () => Promise.reject(new Error("db")) };

    expect(await clearHistory(NOTEBOOK_ID, OWNER, { history })).toBe("unavailable");
  });
});
