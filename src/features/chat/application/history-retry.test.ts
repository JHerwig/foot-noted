import { describe, expect, it } from "vitest";
import type { AnswerQuestionResult } from "./answer-question";
import { retryExchange, type Exchange, type StoredResult } from "./history";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const OWNER = "11111111-1111-4111-8111-111111111111";

const failed: StoredResult = {
  status: "provider-error",
  reason: "timeout",
  understood: "Frist",
  rewritten: true,
  sources: [{ sourceId: "s", sourceName: "Skript", status: "failed" }],
};
const answered: StoredResult = {
  status: "answered",
  understood: "Frist",
  rewritten: true,
  sources: [{ sourceId: "s", sourceName: "Skript", status: "no-match" }],
  answers: [{ text: "Drei Monate.", citations: [] }],
};

const exchange = (id: string, question: string): Exchange => ({ id, question, result: failed });

function setup(
  next: AnswerQuestionResult,
  exchanges = [exchange("a", "Erste"), exchange("b", "Zweite")],
) {
  const asked: { question: string; context: { question: string; understood: string }[] }[] = [];
  const replaced: { exchangeId: string; result: StoredResult }[] = [];
  const deps = {
    history: {
      list: () => Promise.resolve(exchanges),
      replace(exchangeId: string, _notebook: string, _owner: string, result: StoredResult) {
        replaced.push({ exchangeId, result });
        return Promise.resolve();
      },
    },
    answer(question: string, context: { question: string; understood: string }[]) {
      asked.push({ question, context });
      return Promise.resolve(next);
    },
  };
  return { deps, asked, replaced };
}

const retry = (exchangeId: string, deps: ReturnType<typeof setup>["deps"]) =>
  retryExchange({ notebookId: NOTEBOOK_ID, exchangeId, ownerId: OWNER }, deps);

describe("retryExchange", () => {
  it("asks the question again with the questions before it and swaps the stored outcome", async () => {
    const { deps, asked, replaced } = setup(answered);

    expect(await retry("b", deps)).toEqual({ status: "retried", result: answered });
    expect(asked).toEqual([
      { question: "Zweite", context: [{ question: "Erste", understood: "Frist" }] },
    ]);
    expect(replaced).toEqual([{ exchangeId: "b", result: answered }]);
  });

  it("gives the first question no context", async () => {
    const { deps, asked } = setup(answered);

    await retry("a", deps);

    expect(asked[0]?.context).toEqual([]);
  });

  it("returns an outcome that does not belong in a history without storing it", async () => {
    const { deps, replaced } = setup({ status: "unavailable" });

    expect(await retry("a", deps)).toEqual({
      status: "retried",
      result: { status: "unavailable" },
    });
    expect(replaced).toEqual([]);
  });

  it("does not know an exchange that is not there", async () => {
    const { deps, asked } = setup(answered);

    expect(await retry("zzz", deps)).toEqual({ status: "not-found" });
    expect(asked).toEqual([]);
  });

  it("does not look up an id that is not a UUID", async () => {
    const { deps } = setup(answered);

    expect(
      await retryExchange({ notebookId: "nope", exchangeId: "a", ownerId: OWNER }, deps),
    ).toEqual({ status: "not-found" });
  });

  it("reports a failure of the history or the answer", async () => {
    const { deps } = setup(answered);

    const broken = {
      ...deps,
      history: { ...deps.history, list: () => Promise.reject(new Error("db")) },
    };

    expect(await retry("a", broken)).toEqual({ status: "unavailable" });
  });
});
