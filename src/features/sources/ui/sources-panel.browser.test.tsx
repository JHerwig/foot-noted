import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { SourceSummary } from "../application/list-sources";
import { type SourcesMode, SourcesPanel } from "./sources-panel";

const TOUCH_TARGET_PX = 44;
const MEGABYTE = 1024 * 1024;

const FAILURE_MESSAGES: [string, RegExp][] = [
  ["corrupt", /beschädigt oder kein gültiges PDF/],
  ["encrypted", /passwortgeschützt/],
  ["too-many-pages", /zu viele Seiten/],
  ["timeout", /zu lange gedauert/],
  ["memory", /zu aufwendig/],
  ["scanned-no-ocr", /nur Bilder und keinen Text/],
];

const tooltipText = () => page.getByRole("tooltip").element().textContent;

function source(overrides: Partial<SourceSummary> & { name: string }): SourceSummary {
  return {
    id: overrides.name,
    status: "ready",
    pageCount: 1,
    failureReason: null,
    originalDate: null,
    originalDateOrigin: null,
    ...overrides,
  };
}

function failed(name: string, failureReason = "corrupt") {
  return source({ name, status: "failed", failureReason });
}

function panel(
  sources: SourceSummary[],
  mode: SourcesMode = "edit",
  sizes: Record<string, number> | null = null,
) {
  return (
    <SourcesPanel
      notebookId="notebook-1"
      sources={sources}
      mode={mode}
      usage={{ status: "unavailable" }}
      sizes={sizes ? { status: "ok", bytesBySourceId: sizes } : { status: "unavailable" }}
      start={vi.fn()}
      complete={vi.fn()}
      retry={vi.fn()}
      remove={vi.fn()}
    />
  );
}

describe("SourcesPanel list", () => {
  it("says so when a notebook has no sources", async () => {
    const screen = await render(panel([]));

    await expect.element(screen.getByText("Noch keine Quellen.")).toBeVisible();
  });

  it("shows the name, the page count and the date, and no badge for a ready source", async () => {
    const screen = await render(
      panel([
        source({
          name: "Mietvertrag.pdf",
          pageCount: 12,
          originalDate: new Date("2023-05-06T07:08:09Z"),
          originalDateOrigin: "xmp",
        }),
      ]),
    );

    await expect.element(screen.getByText("Mietvertrag.pdf")).toBeVisible();
    await expect.element(screen.getByText("12 Seiten")).toBeVisible();
    await expect.element(screen.getByText("06.05.2023")).toBeVisible();
    expect(screen.getByRole("listitem").getByText("Bereit").elements()).toHaveLength(0);
  });

  it("explains where the date comes from, as the metadata gives it", async () => {
    const screen = await render(
      panel([
        source({
          name: "Neu.pdf",
          originalDate: new Date("2023-05-06T07:08:09Z"),
          originalDateOrigin: "xmp",
        }),
        source({
          name: "Alt.pdf",
          originalDate: new Date("2001-02-03T04:05:06Z"),
          originalDateOrigin: "info",
        }),
      ]),
    );

    const xmp = screen.getByRole("button", { name: "06.05.2023" });
    const element = xmp.element();
    const reachBeyondEdge = Math.abs(parseFloat(getComputedStyle(element, "::after").top));
    expect(element.getBoundingClientRect().height + 2 * reachBeyondEdge).toBeGreaterThanOrEqual(
      TOUCH_TARGET_PX,
    );
    await xmp.click();
    await expect.poll(tooltipText).toContain("laut XMP-Metadaten");

    await screen.getByRole("button", { name: "03.02.2001" }).click();
    await expect.poll(tooltipText).toContain("älteren PDF-Dateiinformationen");
  });

  it("shows no date for a source without one", async () => {
    const screen = await render(panel([source({ name: "Ohne.pdf" })]));

    await expect.element(screen.getByText("Ohne.pdf")).toBeVisible();
    expect(screen.getByRole("button", { name: /\d{2}\.\d{2}\.\d{4}/ }).elements()).toHaveLength(0);
  });

  it("shows the storage of every source", async () => {
    const screen = await render(
      panel([source({ name: "Gross.pdf" }), source({ name: "Klein.pdf" })], "edit", {
        "Gross.pdf": 5 * MEGABYTE,
        "Klein.pdf": MEGABYTE / 2,
      }),
    );

    await expect.element(screen.getByText("5 MB", { exact: true })).toBeVisible();
    await expect.element(screen.getByText("0,5 MB", { exact: true })).toBeVisible();
  });
});

describe("SourcesPanel failures", () => {
  it("names the reason of a failed source only after a click and offers no retry for it", async () => {
    const screen = await render(panel([failed("Geschuetzt.pdf", "encrypted")]));

    expect(screen.getByText(/passwortgeschützt.*erneut hoch/).elements()).toHaveLength(0);
    await screen.getByRole("button", { name: /Fehlergrund anzeigen/ }).click();
    await expect.element(screen.getByText(/passwortgeschützt.*erneut hoch/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Erneut versuchen" }).elements()).toHaveLength(0);
  });

  it.each(FAILURE_MESSAGES)("explains a source that failed as %s", async (reason, message) => {
    const screen = await render(panel([failed(`${reason}.pdf`, reason)]));

    await screen.getByRole("button", { name: /Fehlgeschlagen/ }).click();

    await expect.element(screen.getByText(message)).toBeVisible();
  });

  it("calls a PDF with unreadable pages incomplete and names those pages", async () => {
    const screen = await render(
      panel([source({ name: "Gemischt.pdf", pageCount: 6, unreadablePages: [2, 5] })]),
    );

    expect(screen.getByText("Fehlgeschlagen").elements()).toHaveLength(0);
    await screen.getByRole("button", { name: /Unvollständig/ }).click();
    await expect
      .element(screen.getByText(/Seiten 2 und 5 enthalten keinen lesbaren Text/))
      .toBeVisible();
  });

  it("shows no badge for a source with text on every page", async () => {
    const screen = await render(panel([source({ name: "Vollständig.pdf", pageCount: 3 })]));

    await expect.element(screen.getByText("Vollständig.pdf")).toBeVisible();
    expect(screen.getByText("Unvollständig").elements()).toHaveLength(0);
    expect(screen.getByText("Fehlgeschlagen").elements()).toHaveLength(0);
  });

  it("offers no retry for a source that is ready", async () => {
    const screen = await render(panel([source({ name: "Fertig.pdf", pageCount: 2 })]));

    await expect.element(screen.getByText("Fertig.pdf")).toBeVisible();
    expect(screen.getByRole("button", { name: "Erneut versuchen" }).elements()).toHaveLength(0);
  });
});

describe("SourcesPanel modes", () => {
  it("groups the sources into ready and failed in edit mode", async () => {
    const screen = await render(
      panel([
        source({ name: "Gut.pdf" }),
        source({ name: "Laeuft.pdf", status: "processing" }),
        failed("Kaputt.pdf"),
      ]),
    );

    const ready = screen.getByRole("region", { name: "Bereit" });
    const failedGroup = screen.getByRole("region", { name: "Fehlerhaft" });
    await expect.element(ready.getByText("Gut.pdf")).toBeVisible();
    await expect.element(ready.getByText("Laeuft.pdf")).toBeVisible();
    await expect.element(failedGroup.getByText("Kaputt.pdf")).toBeVisible();
    expect(ready.getByText("Kaputt.pdf").elements()).toHaveLength(0);
  });

  it("does not show a group without sources", async () => {
    const screen = await render(panel([source({ name: "Gut.pdf" })]));

    await expect.element(screen.getByRole("region", { name: "Bereit" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Fehlerhaft" }).elements()).toHaveLength(0);
  });

  it("lists the sources in one list and hides failed ones in view mode", async () => {
    const screen = await render(panel([source({ name: "Gut.pdf" }), failed("Kaputt.pdf")], "view"));

    await expect.element(screen.getByText("Gut.pdf")).toBeVisible();
    expect(screen.getByText("Kaputt.pdf").elements()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Erneut versuchen" }).elements()).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Bereit" }).elements()).toHaveLength(0);
  });

  it("shows an empty state in view mode when only failed sources exist", async () => {
    const screen = await render(panel([failed("Kaputt.pdf")], "view"));

    await expect.element(screen.getByText("Keine fehlerfreien Quellen.")).toBeVisible();
    expect(screen.getByText("Kaputt.pdf").elements()).toHaveLength(0);
  });

  it("shows the hint about training before a file is chosen", async () => {
    const screen = await render(panel([]));

    await expect.element(screen.getByText(/zum Training verwendet werden/)).toBeVisible();
  });
});
