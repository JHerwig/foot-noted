import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { type SourcesMode, SourcesPanel } from "./sources-panel";

const PREVIEW_HINT = "Vorschau: Markdown-Dateien als Quelle sind noch nicht verfügbar.";
const BUTTON_NAME = "+ Markdown hinzufügen";

function panel(mode: SourcesMode, spy = vi.fn()) {
  return (
    <SourcesPanel
      notebookId="notebook-1"
      sources={[]}
      mode={mode}
      usage={{ status: "unavailable" }}
      sizes={{ status: "unavailable" }}
      start={spy}
      complete={spy}
      retry={spy}
      remove={spy}
    />
  );
}

describe("SourcesPanel Markdown preview placeholder", () => {
  it("is focusable, aria-disabled and explains itself on focus", async () => {
    const screen = await render(panel("edit"));
    const button = screen.getByRole("button", { name: BUTTON_NAME });

    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await expect.element(button).not.toHaveAttribute("disabled");
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await expect.element(page.getByRole("tooltip")).toHaveTextContent(PREVIEW_HINT);
  });

  it("shows the hint on tap and does nothing else", async () => {
    const spy = vi.fn();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const screen = await render(panel("edit", spy));

    await screen.getByRole("button", { name: BUTTON_NAME }).click({ force: true });

    await expect.element(page.getByRole("tooltip")).toHaveTextContent(PREVIEW_HINT);
    expect(spy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("is not shown in view mode", async () => {
    const screen = await render(panel("view"));

    await expect.element(screen.getByRole("button", { name: BUTTON_NAME })).not.toBeInTheDocument();
  });
});
