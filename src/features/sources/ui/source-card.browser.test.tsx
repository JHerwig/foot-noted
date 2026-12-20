import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { SourceSummary } from "../application/list-sources";
import { SourceCard } from "./source-card";

const TOUCH_TARGET_PX = 44;
const SOURCES_COLUMN_PX = 296;
const MOBILE_VIEWPORT = { width: 393, height: 851 };

const source: SourceSummary = {
  id: "source-1",
  name: "Nebenkostenabrechnung2025Abschlussbericht.pdf",
  status: "ready",
  pageCount: 12,
  failureReason: null,
  originalDate: null,
  originalDateOrigin: null,
};

function card(editable: boolean) {
  return (
    <ul style={{ width: SOURCES_COLUMN_PX }}>
      <SourceCard
        source={source}
        sizeBytes={2_000_000}
        editable={editable}
        retry={vi.fn()}
        remove={vi.fn()}
      />
    </ul>
  );
}

describe("SourceCard", () => {
  it("reaches at least 44 px to tap on the delete button", async () => {
    await page.viewport(MOBILE_VIEWPORT.width, MOBILE_VIEWPORT.height);
    const screen = await render(card(true));

    const button = screen.getByRole("button", { name: /löschen$/ });
    await expect.element(button).toBeVisible();
    const element = button.element();
    const reachBeyondEdge = Math.abs(parseFloat(getComputedStyle(element, "::after").top));
    expect(element.getBoundingClientRect().height + 2 * reachBeyondEdge).toBeGreaterThanOrEqual(
      TOUCH_TARGET_PX,
    );
  });

  it("shows the size and the pages, but no buttons, in view mode", async () => {
    const screen = await render(card(false));

    await expect.element(screen.getByText("12 Seiten")).toBeVisible();
    await expect.element(screen.getByText("2 MB")).toBeVisible();
    expect(screen.getByRole("button").elements()).toHaveLength(0);
  });

  it("closes the delete dialog with Esc without deleting", async () => {
    const remove = vi.fn();
    const screen = await render(
      <ul>
        <SourceCard source={source} editable retry={vi.fn()} remove={remove} />
      </ul>,
    );

    await screen.getByRole("button", { name: /löschen$/ }).click();
    await expect.element(page.getByRole("alertdialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });

  it("keeps the delete button small but reaches at least 44 px on every side of it", async () => {
    await page.viewport(MOBILE_VIEWPORT.width, MOBILE_VIEWPORT.height);
    const screen = await render(card(true));

    const button = screen.getByRole("button", { name: /löschen$/ });
    await expect.element(button).toBeVisible();
    const box = button.element().getBoundingClientRect();
    expect(box.width).toBeLessThan(TOUCH_TARGET_PX);
    const reach = (TOUCH_TARGET_PX - box.width) / 2 - 0.5;
    const probes: [number, number][] = [
      [box.left - reach, box.top + box.height / 2],
      [box.right + reach, box.top + box.height / 2],
      [box.left + box.width / 2, box.top - reach],
      [box.left + box.width / 2, box.bottom + reach],
    ];
    for (const [x, y] of probes) {
      expect(document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label")).toBe(
        `${source.name} löschen`,
      );
    }
  });

  it("closes the delete dialog with Cancel without deleting", async () => {
    const remove = vi.fn();
    const screen = await render(
      <ul>
        <SourceCard source={source} editable retry={vi.fn()} remove={remove} />
      </ul>,
    );

    await screen.getByRole("button", { name: /löschen$/ }).click();
    await page.getByRole("button", { name: "Abbrechen" }).click();

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });
});
