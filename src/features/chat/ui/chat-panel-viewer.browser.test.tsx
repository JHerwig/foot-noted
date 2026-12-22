import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { ViewerProvider, useViewer } from "@/shared/viewer/viewer-context";
import type { AnswerQuestionResult } from "../application/answer-question";
import type { SourceHit, SourceSearchResult } from "../application/search-notebook";
import { ChatPanel } from "./chat-panel";

const hit = (pageNumber: number, rank: number): SourceHit => ({
  pageNumber,
  chunkIndex: 0,
  text: "Kündigung",
  rank,
});

const found = (sourceName: string, hits: SourceHit[]): SourceSearchResult => ({
  sourceId: `${sourceName}-id`,
  sourceName,
  status: "found",
  hits,
});

const processing: SourceSearchResult = {
  sourceId: "Läuft-id",
  sourceName: "Läuft.pdf",
  status: "not-ready",
  reason: "processing",
};

function TargetProbe() {
  const { target } = useViewer();
  return (
    <p data-testid="target">
      {target ? `${target.sourceId} page ${target.page} quote ${String(target.quote)}` : "none"}
    </p>
  );
}

async function askWith(sources: SourceSearchResult[]) {
  const result: AnswerQuestionResult = {
    status: "no-answer",
    reason: "unconfirmed",
    understood: "Kündigung",
    rewritten: true,
    sources,
  };
  const notebookSources = sources.map(({ sourceId, sourceName }) => ({
    id: sourceId,
    name: sourceName,
  }));
  const screen = await render(
    <ViewerProvider>
      <div style={{ display: "flex", flexDirection: "column", height: 600 }}>
        <ChatPanel
          sources={notebookSources}
          initialExchanges={[]}
          clear={vi.fn()}
          retry={vi.fn()}
          ask={vi.fn().mockResolvedValue({ result, exchangeId: "e1" })}
        />
      </div>
      <TargetProbe />
    </ViewerProvider>,
  );
  await screen.getByLabelText("Frage", { exact: true }).fill("Wie ist die Kündigung?");
  await screen.getByRole("button", { name: "Fragen", exact: true }).click();
  await expect.element(screen.getByText("Gesucht nach:")).toBeVisible();
  return screen;
}

describe("ChatPanel opening the sources of a result", () => {
  it("opens an unsure source at the page of its best hit, without a quote to mark", async () => {
    const screen = await askWith([found("Hausordnung.pdf", [hit(3, 1), hit(1, 2)])]);

    await screen.getByRole("button", { name: "Hausordnung.pdf", exact: true }).click();

    await expect
      .element(screen.getByTestId("target"))
      .toHaveTextContent("Hausordnung.pdf-id page 3 quote null");
  });

  it("gives a source that was not searched no way to open it", async () => {
    const screen = await askWith([found("Hausordnung.pdf", [hit(1, 1)]), processing]);

    await screen.getByRole("button", { name: /Fehler 1/ }).click();

    await expect.element(screen.getByText("Läuft.pdf")).toBeVisible();
    expect(screen.getByRole("button", { name: "Läuft.pdf", exact: true }).elements()).toHaveLength(
      0,
    );
  });
});
