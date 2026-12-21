import "@/app/globals.css";
import { describe, expect, it, vi, type Mock } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AnswerQuestionResult } from "../application/answer-question";
import type { AskOutcome } from "../application/history";
import { ChatPanel } from "./chat-panel";

type Ask = (question: string) => Promise<AskOutcome>;
type AskMock = Mock<Ask>;

const VIEWPORTS = [
  ["narrow phone", 360, 640],
  ["desktop", 1280, 800],
] as const;

const noAnswer: AnswerQuestionResult = {
  status: "no-answer",
  reason: "no-passage",
  understood: "Kündigung",
  rewritten: true,
  sources: [],
};

async function show(options: { hasSources?: boolean; ask?: AskMock } = {}) {
  const {
    hasSources = true,
    ask = vi.fn<Ask>().mockResolvedValue({ result: noAnswer, exchangeId: "e1" }),
  } = options;
  await render(
    <ChatPanel
      sources={hasSources ? [{ id: "a", name: "A.pdf" }] : []}
      initialExchanges={[]}
      ask={ask}
      clear={vi.fn()}
      retry={vi.fn()}
    />,
  );
  return { ask, field: page.getByRole("textbox", { name: "Frage" }) };
}

describe.each(VIEWPORTS)("question field keyboard on a %s", (_label, width, height) => {
  it("asks on Enter without inserting a line break", async () => {
    await page.viewport(width, height);
    const { ask, field } = await show();

    await userEvent.type(field, "Kündigung{Enter}");

    expect(ask).toHaveBeenCalledExactlyOnceWith("Kündigung");
  });

  it("inserts a line break on Shift+Enter without asking", async () => {
    await page.viewport(width, height);
    const { ask, field } = await show();

    await userEvent.type(field, "Eins{Shift>}{Enter}{/Shift}Zwei");

    expect(ask).not.toHaveBeenCalled();
    expect((field.element() as HTMLTextAreaElement).value).toBe("Eins\nZwei");
  });

  it("asks nothing on Enter in an empty field", async () => {
    await page.viewport(width, height);
    const { ask, field } = await show();

    await userEvent.type(field, "{Enter}");

    expect(ask).not.toHaveBeenCalled();
  });

  it("asks nothing on Enter when the notebook has no sources", async () => {
    await page.viewport(width, height);
    const { ask, field } = await show({ hasSources: false });

    await userEvent.type(field, "Kündigung{Enter}");

    expect(ask).not.toHaveBeenCalled();
  });

  it("asks nothing on Enter while a question is running", async () => {
    await page.viewport(width, height);
    const ask = vi.fn<Ask>().mockReturnValue(new Promise<AskOutcome>(() => undefined));
    const { field } = await show({ ask });

    await userEvent.type(field, "Eins{Enter}");
    await userEvent.type(field, "Zwei{Enter}");

    expect(ask).toHaveBeenCalledExactlyOnceWith("Eins");
  });

  it("does not ask on Enter while an IME composes", async () => {
    await page.viewport(width, height);
    const { ask, field } = await show();
    await userEvent.type(field, "かんじ");

    field.element().dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(ask).not.toHaveBeenCalled();
  });
});
