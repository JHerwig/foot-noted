import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { Answer, AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { ChatPanel } from "./chat-panel";

const TOUCH_TARGET_PX = 44;
const NO_ANSWER_TEXT = /Keine passende Stelle gefunden/;

type Found = Extract<SourceSearchResult, { status: "found" }>;

const found = (sourceName: string, pageNumber = 1): Found => ({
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

const searchedOf = (sources: SourceSearchResult[]) => ({
  understood: "Kündigung",
  rewritten: true,
  sources,
});

const answerCiting = (source: Found, text = "Antwort"): Answer => ({
  text,
  citations: [
    {
      sourceId: source.sourceId,
      sourceName: source.sourceName,
      pageNumber: source.hits[0]?.pageNumber ?? 1,
      quote: "Kündigung",
    },
  ],
});

// The first source with a hit is the one the answer cites, so a result with a hit stands for an
// answered question and one without for a search that found nothing.
function ok(sources: SourceSearchResult[]): AnswerQuestionResult {
  const cited = sources.find((source): source is Found => source.status === "found");
  return cited
    ? { status: "answered", answers: [answerCiting(cited)], ...searchedOf(sources) }
    : { status: "no-answer", reason: "no-passage", ...searchedOf(sources) };
}

// The panel without a history: these tests are about the result of one question.
const panelProps = (sources: { id: string; name: string }[]) => ({
  sources,
  initialExchanges: [],
  clear: vi.fn(),
  retry: vi.fn(),
});

// The notebook has the sources the search went through, so no cited source counts as deleted.
const notebookSourcesOf = (result: AnswerQuestionResult) =>
  "sources" in result
    ? result.sources.map(({ sourceId, sourceName }) => ({ id: sourceId, name: sourceName }))
    : [{ id: "a", name: "A.pdf" }];

async function askWith(result: AnswerQuestionResult, sources = notebookSourcesOf(result)) {
  const screen = await render(
    <div style={{ display: "flex", flexDirection: "column", height: 600 }}>
      <ChatPanel
        {...panelProps(sources)}
        ask={vi.fn().mockResolvedValue({ result, exchangeId: "e1" })}
      />
    </div>,
  );
  await screen.getByLabelText("Frage", { exact: true }).fill("Wie ist die Kündigung?");
  await screen.getByRole("button", { name: "Fragen", exact: true }).click();
  await expect.element(screen.getByText("Gesucht nach:")).toBeVisible();
  return screen;
}

describe("ChatPanel without sources", () => {
  it("cannot ask and says why", async () => {
    const screen = await render(<ChatPanel {...panelProps([])} ask={vi.fn()} />);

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
    const ask = vi
      .fn()
      .mockResolvedValue({ result: { status: "invalid-question" }, exchangeId: null });
    const screen = await render(
      <ChatPanel {...panelProps([{ id: "a", name: "A.pdf" }])} ask={ask} />,
    );

    await screen.getByLabelText("Frage", { exact: true }).fill("?!");
    await screen.getByRole("button", { name: "Fragen", exact: true }).click();

    await expect.element(screen.getByText(/mindestens einem Wort/)).toBeVisible();
  });
});

describe("ChatPanel result groups", () => {
  it("opens the answer, closes the errors and leaves out sources without a passage", async () => {
    const screen = await askWith(
      ok([found("Mietvertrag.pdf", 4), noMatch("Hausordnung.pdf"), processing("Läuft.pdf")]),
    );

    await expect
      .element(screen.getByRole("button", { name: /Erfolgreiche Treffer 1/ }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Mietvertrag.pdf, Seite 4")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /Fehler 1/ }))
      .toHaveAttribute("aria-expanded", "false");
    await expect.element(screen.getByText("Läuft.pdf")).not.toBeVisible();
    expect(screen.getByText("Hausordnung.pdf").elements()).toHaveLength(0);
    expect(screen.getByText("Keine passende Stelle").elements()).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Unsichere Treffer/ }).elements()).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: /Widersprüchliche Treffer/ }).elements(),
    ).toHaveLength(0);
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
    await expect.element(screen.getByText("Antwort")).not.toBeVisible();

    await userEvent.keyboard(" ");
    await expect.element(hits).toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Antwort")).toBeVisible();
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

describe("ChatPanel confidence of the results", () => {
  const unsure = (result: Omit<Extract<AnswerQuestionResult, { status: "no-answer" }>, "status">) =>
    ({ status: "no-answer", ...result }) as const;

  it("shows sources with a passage but no confirmed answer as unsure and says so", async () => {
    const screen = await askWith(
      unsure({ reason: "unconfirmed", ...searchedOf([found("Hausordnung.pdf")]) }),
    );

    await expect
      .element(screen.getByRole("button", { name: /Unsichere Treffer 1/ }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText("Hausordnung.pdf")).toBeVisible();
    await expect.element(screen.getByText(/keine belegbare Antwort/)).toBeVisible();
    expect(screen.getByText(NO_ANSWER_TEXT).elements()).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Erfolgreiche Treffer/ }).elements()).toHaveLength(0);
  });

  it("closes the unsure sources when an answer is shown and lists only the ones it does not cite", async () => {
    const cited = found("Mietvertrag.pdf");
    const screen = await askWith({
      status: "answered",
      answers: [answerCiting(cited)],
      ...searchedOf([cited, found("Hausordnung.pdf")]),
    });

    await expect
      .element(screen.getByRole("button", { name: /Unsichere Treffer 1/ }))
      .toHaveAttribute("aria-expanded", "false");
    await screen.getByRole("button", { name: /Unsichere Treffer 1/ }).click();
    await expect.element(screen.getByText("Hausordnung.pdf")).toBeVisible();
    await expect.element(screen.getByText("1 Stelle gefunden (Seite 1)")).toBeVisible();
  });

  it("puts the warning before the contradicting answers and leaves out the successful ones", async () => {
    const [first, second] = [found("Alt.pdf"), found("Neu.pdf")];
    const screen = await askWith({
      status: "answered",
      answers: [answerCiting(first, "Ein Monat"), answerCiting(second, "Drei Monate")],
      ...searchedOf([first, second]),
    });

    await expect
      .element(screen.getByRole("button", { name: /Widersprüchliche Treffer 2/ }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByRole("status")).toBeVisible();
    await expect.element(screen.getByText(/Die Quellen widersprechen sich/)).toBeVisible();
    await expect.element(screen.getByText("Ein Monat")).toBeVisible();
    await expect.element(screen.getByText("Drei Monate")).toBeVisible();
    expect(screen.getByRole("button", { name: /Erfolgreiche Treffer/ }).elements()).toHaveLength(0);
  });

  it("colours the count of each group by what it says", async () => {
    const cited = found("Mietvertrag.pdf");
    const screen = await askWith({
      status: "answered",
      answers: [answerCiting(cited)],
      ...searchedOf([cited, found("Hausordnung.pdf"), processing("Läuft.pdf")]),
    });

    const badge = (name: RegExp) =>
      screen.getByRole("button", { name }).element().querySelector("span span")?.className ?? "";
    expect(badge(/Erfolgreiche Treffer/)).toContain("text-success");
    expect(badge(/Unsichere Treffer/)).toContain("text-warn");
    expect(badge(/Fehler/)).toContain("text-danger");
  });

  it("shows a retry button next to each source that was not searched", async () => {
    const cited = found("Mietvertrag.pdf");
    const screen = await askWith({
      status: "answered",
      answers: [answerCiting(cited)],
      ...searchedOf([cited, processing("Läuft.pdf")]),
    });

    await screen.getByRole("button", { name: /Fehler 1/ }).click();

    await expect
      .element(screen.getByRole("button", { name: "Läuft.pdf erneut versuchen" }))
      .toBeEnabled();
  });
});
