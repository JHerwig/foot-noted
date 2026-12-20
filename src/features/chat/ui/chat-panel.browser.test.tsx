import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { ChatPanel } from "./chat-panel";

const TOUCH_TARGET_PX = 44;
const NO_ANSWER_TEXT = /Keine passende Stelle gefunden/;

const found = (sourceName: string, pageNumber = 1): SourceSearchResult => ({
  sourceId: sourceName,
  sourceName,
  status: "found",
  hits: [{ pageNumber, chunkIndex: 0, text: "Kündigung", rank: 1 }],
});
const noMatch = (sourceName: string): SourceSearchResult => ({
  sourceId: sourceName,
  sourceName,
  status: "no-match",
});
const processing = (sourceName: string): SourceSearchResult => ({
  sourceId: sourceName,
  sourceName,
  status: "not-ready",
  reason: "processing",
});

// The groups of hits belong to an answer, so a result with a hit stands for an answered question.
function ok(sources: SourceSearchResult[]): AnswerQuestionResult {
  const searched = { understood: "Kündigung", rewritten: true, sources };
  return sources.some((source) => source.status === "found")
    ? { status: "answered", answers: [{ text: "Antwort", citations: [] }], ...searched }
    : { status: "no-answer", reason: "no-passage", ...searched };
}

async function askWith(result: AnswerQuestionResult, sources = [{ id: "a", name: "A.pdf" }]) {
  const screen = await render(
    <div style={{ display: "flex", flexDirection: "column", height: 600 }}>
      <ChatPanel sources={sources} ask={vi.fn().mockResolvedValue(result)} />
    </div>,
  );
  await screen.getByLabelText("Frage", { exact: true }).fill("Kündigung");
  await screen.getByRole("button", { name: "Fragen", exact: true }).click();
  await expect.element(screen.getByText("Gesucht nach:")).toBeVisible();
  return screen;
}

describe("ChatPanel without sources", () => {
  it("cannot ask and says why", async () => {
    const screen = await render(<ChatPanel sources={[]} ask={vi.fn()} />);

    await screen.getByLabelText("Frage", { exact: true }).fill("Gibt es hier etwas?");

    await expect
      .element(screen.getByRole("button", { name: "Fragen", exact: true }))
      .toBeDisabled();
    await expect
      .element(screen.getByText("Lade ein PDF hoch, dann kannst du Fragen dazu stellen."))
      .toBeVisible();
  });
});

describe("ChatPanel refusals", () => {
  it("explains that a question needs a word", async () => {
    const ask = vi.fn().mockResolvedValue({ status: "invalid-question" });
    const screen = await render(<ChatPanel sources={[{ id: "a", name: "A.pdf" }]} ask={ask} />);

    await screen.getByLabelText("Frage", { exact: true }).fill("?!");
    await screen.getByRole("button", { name: "Fragen", exact: true }).click();

    await expect.element(screen.getByText(/mindestens einem Wort/)).toBeVisible();
  });
});

describe("ChatPanel result groups", () => {
  it("opens the hits, closes the errors and leaves out sources without a passage", async () => {
    const screen = await askWith(
      ok([found("Mietvertrag.pdf", 4), noMatch("Hausordnung.pdf"), processing("Läuft.pdf")]),
    );

    await expect
      .element(screen.getByRole("button", { name: /Erfolgreiche Treffer 1/ }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Mietvertrag.pdf")).toBeVisible();
    await expect.element(screen.getByText("1 Stelle gefunden (Seite 4)")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /Fehler 1/ }))
      .toHaveAttribute("aria-expanded", "false");
    await expect.element(screen.getByText("Läuft.pdf")).not.toBeVisible();
    expect(screen.getByText("Hausordnung.pdf").elements()).toHaveLength(0);
    expect(screen.getByText("Keine passende Stelle").elements()).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Widersprüche/ }).elements()).toHaveLength(0);
  });

  it("opens the errors on a click and names what happened to each source", async () => {
    const screen = await askWith(
      ok([found("Mietvertrag.pdf"), processing("Läuft.pdf"), processing("Lädt.pdf")]),
    );

    await screen.getByRole("button", { name: /Fehler 2/ }).click();

    await expect
      .element(screen.getByRole("button", { name: /Fehler 2/ }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Läuft.pdf")).toBeVisible();
    await expect.element(screen.getByText("Lädt.pdf")).toBeVisible();
    expect(screen.getByText("Noch in Verarbeitung, nicht durchsucht").elements()).toHaveLength(2);
  });

  it("can be operated with the keyboard", async () => {
    const screen = await askWith(ok([found("Mietvertrag.pdf")]));
    const hits = screen.getByRole("button", { name: /Erfolgreiche Treffer/ });

    hits.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(hits).toHaveAttribute("aria-expanded", "false");
    await expect.element(screen.getByText("Mietvertrag.pdf")).not.toBeVisible();

    await userEvent.keyboard(" ");
    await expect.element(hits).toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Mietvertrag.pdf")).toBeVisible();
  });

  it("makes the heading of a section a touch target of at least 44 px", async () => {
    const screen = await askWith(ok([found("Mietvertrag.pdf")]));

    const heading = screen.getByRole("button", { name: /Erfolgreiche Treffer/ });
    expect(heading.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(
      TOUCH_TARGET_PX,
    );
  });

  it("replaces the sections by the no-answer message without a hit and without an error", async () => {
    const screen = await askWith(ok([noMatch("Hausordnung.pdf")]));

    await expect.element(screen.getByText(NO_ANSWER_TEXT)).toBeVisible();
    expect(screen.getByRole("button", { name: /Erfolgreiche Treffer/ }).elements()).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Fehler/ }).elements()).toHaveLength(0);
    expect(screen.getByText("Hausordnung.pdf").elements()).toHaveLength(0);
  });
});
