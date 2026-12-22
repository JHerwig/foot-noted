import "@/app/globals.css";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AnswerQuestionResult } from "../application/answer-question";
import { Outcome } from "./chat-outcome";

const ASKED = "Wie viele Personen wohnen da?";

const noAnswerFor = (understood: string): AnswerQuestionResult => ({
  status: "no-answer",
  reason: "no-passage",
  understood,
  rewritten: true,
  sources: [],
});

async function renderOutcome(understood: string) {
  await render(
    <Outcome question={ASKED} result={noAnswerFor(understood)} deletedSourceIds={new Set()} />,
  );
  await expect.element(page.getByText(/Keine passende Stelle gefunden/)).toBeVisible();
}

describe("Outcome showing the understood question", () => {
  it("shows it when it differs from the asked question", async () => {
    await renderOutcome("Anzahl der Bewohner der Wohnung");

    await expect
      .element(page.getByText("Gesucht nach: Anzahl der Bewohner der Wohnung"))
      .toBeVisible();
  });

  it("leaves it out when it equals the asked question", async () => {
    await renderOutcome(ASKED);

    await expect.element(page.getByText("Gesucht nach:")).not.toBeInTheDocument();
  });

  it("leaves it out when it differs only in case, punctuation and whitespace", async () => {
    await renderOutcome("  wie viele   personen wohnen da ");

    await expect.element(page.getByText("Gesucht nach:")).not.toBeInTheDocument();
  });
});
