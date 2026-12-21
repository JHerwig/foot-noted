import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ProvidersPreview } from "./providers-preview";

const PREVIEW_HINT = "Vorschau: Mehrere KI-Provider sind noch nicht verfügbar.";
const BUTTON_NAME = "+ KI-Provider hinzufügen";

describe("ProvidersPreview", () => {
  it("describes the three planned points", async () => {
    const screen = await render(<ProvidersPreview />);

    await expect.element(screen.getByText(/beliebig viele weitere KI-Provider/)).toBeVisible();
    await expect.element(screen.getByText(/Token-Kontingent/)).toBeVisible();
    await expect.element(screen.getByText(/nächsten Provider in der Reihenfolge/)).toBeVisible();
  });

  it("has a focusable, aria-disabled button that explains itself on focus", async () => {
    const screen = await render(<ProvidersPreview />);
    const button = screen.getByRole("button", { name: BUTTON_NAME });

    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await expect.element(button).not.toHaveAttribute("disabled");
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await expect.element(page.getByRole("tooltip")).toHaveTextContent(PREVIEW_HINT);
  });

  it("shows the hint on tap and sends no request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const screen = await render(<ProvidersPreview />);

    await screen.getByRole("button", { name: BUTTON_NAME }).click({ force: true });

    await expect.element(page.getByRole("tooltip")).toHaveTextContent(PREVIEW_HINT);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
