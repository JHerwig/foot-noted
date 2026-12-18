import { describe, expect, it } from "vitest";
import { NO_ANSWER_MESSAGE, providerErrorMessage } from "./search-messages";

describe("providerErrorMessage", () => {
  it("has a different message with a next step for every provider failure", () => {
    const reasons = ["rate-limited", "timeout", "unavailable", "invalid-output"] as const;
    const messages = reasons.map(providerErrorMessage);

    expect(new Set(messages).size).toBe(reasons.length);
    for (const message of messages) expect(message).toMatch(/versuche|Bitte/);
  });
});

describe("NO_ANSWER_MESSAGE", () => {
  it("says no passage was found and what to do", () => {
    expect(NO_ANSWER_MESSAGE).toMatch(/Keine passende Stelle gefunden/);
    expect(NO_ANSWER_MESSAGE).toMatch(/Formuliere/);
  });
});
