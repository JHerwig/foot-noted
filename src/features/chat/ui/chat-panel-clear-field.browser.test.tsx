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

async function show(ask: AskMock) {
  await render(
    <ChatPanel
      sources={[{ id: "a", name: "A.pdf" }]}
      initialExchanges={[]}
      ask={ask}
      clear={vi.fn()}
      retry={vi.fn()}
    />,
  );
  return page.getByRole("textbox", { name: "Frage" });
}

describe.each(VIEWPORTS)("question field after asking on a %s", (_label, width, height) => {
  it("is empty and keeps the focus right away, and the question stays visible", async () => {
    await page.viewport(width, height);
    const ask = vi.fn<Ask>().mockReturnValue(new Promise<AskOutcome>(() => undefined));
    const field = await show(ask);

    await userEvent.type(field, "Kündigung");
    await userEvent.click(page.getByRole("button", { name: "Fragen" }));

    await expect.element(field).toHaveValue("");
    await expect.element(field).toHaveFocus();
    await expect.element(page.getByText("Kündigung", { exact: true })).toBeVisible();
  });

  it("stays empty after the answer arrived", async () => {
    await page.viewport(width, height);
    const field = await show(
      vi.fn<Ask>().mockResolvedValue({ result: noAnswer, exchangeId: "e1" }),
    );

    await userEvent.type(field, "Kündigung");
    await userEvent.click(page.getByRole("button", { name: "Fragen" }));

    await expect.element(page.getByText(/Keine passende Stelle gefunden/)).toBeVisible();
    await expect.element(field).toHaveValue("");
  });

  it("gets the text back when asking fails", async () => {
    await page.viewport(width, height);
    const field = await show(vi.fn<Ask>().mockRejectedValue(new Error("offline")));

    await userEvent.type(field, "Kündigung");
    await userEvent.click(page.getByRole("button", { name: "Fragen" }));

    await expect.element(page.getByText(/konnte gerade nicht gestellt werden/)).toBeVisible();
    await expect.element(field).toHaveValue("Kündigung");
  });

  it("keeps newer text instead of restoring the failed one", async () => {
    await page.viewport(width, height);
    let fail: (reason: Error) => void = () => undefined;
    const field = await show(
      vi.fn<Ask>().mockReturnValue(
        new Promise<AskOutcome>((_resolve, reject) => {
          fail = reject;
        }),
      ),
    );

    await userEvent.type(field, "Alt");
    await userEvent.click(page.getByRole("button", { name: "Fragen" }));
    await userEvent.type(field, "Neu");
    fail(new Error("offline"));

    await expect.element(page.getByText(/konnte gerade nicht gestellt werden/)).toBeVisible();
    await expect.element(field).toHaveValue("Neu");
  });
});
