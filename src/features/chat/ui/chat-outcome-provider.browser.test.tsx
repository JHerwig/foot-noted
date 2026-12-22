import "@/app/globals.css";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AnswerQuestionResult } from "../application/answer-question";
import { Outcome } from "./chat-outcome";

const NAMES = { groq: "Groq", operator: "Admins Claude-Key" };
const searched = { understood: "Frist", rewritten: true, sources: [] };

const answered = (provider?: string): AnswerQuestionResult => ({
  status: "answered",
  answers: [],
  ...searched,
  ...(provider ? { provider } : {}),
});

async function renderOutcome(result: AnswerQuestionResult) {
  await render(
    <Outcome question="Frist" result={result} deletedSourceIds={new Set()} providerNames={NAMES} />,
  );
}

describe("Outcome naming the provider", () => {
  it("names the access that answered", async () => {
    await renderOutcome(answered("operator"));

    await expect.element(page.getByText("Antwort von: Admins Claude-Key")).toBeVisible();
  });

  it("names it for an empty result too", async () => {
    await renderOutcome({
      status: "no-answer",
      reason: "unconfirmed",
      provider: "groq",
      ...searched,
    });

    await expect.element(page.getByText("Antwort von: Groq")).toBeVisible();
  });

  it("has no line for an answer stored before the provider was kept", async () => {
    await renderOutcome(answered());

    await expect.element(page.getByText(/Antwort von/)).not.toBeInTheDocument();
  });

  it("has no line for an error message", async () => {
    await renderOutcome({ status: "provider-error", reason: "no-credit", ...searched });

    await expect.element(page.getByText(/Antwort von/)).not.toBeInTheDocument();
  });
});
