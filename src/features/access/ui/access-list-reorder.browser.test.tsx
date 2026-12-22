import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AccessEntry } from "../application/describe-accesses";
import type { Access } from "../domain/preferences";
import { AccessList } from "./access-list";

const ENTRIES: AccessEntry[] = [
  { access: "own", usable: true, active: true },
  { access: "operator", usable: false, reason: "not-approved", active: false },
  { access: "cloudflare", usable: true, active: true },
  { access: "groq", usable: true, active: true },
];

async function show(reorder = vi.fn().mockResolvedValue({})) {
  await render(<AccessList entries={ENTRIES} toggle={vi.fn()} reorder={reorder} />);
  return reorder;
}

const names = () =>
  Array.from(document.querySelectorAll("li label")).map((label) => label.textContent);

describe("AccessList reordering", () => {
  it("moves an access up by keyboard and saves the new order", async () => {
    const reorder = await show();

    await page.getByRole("button", { name: "Groq nach oben" }).click();

    await vi.waitFor(() =>
      expect(reorder).toHaveBeenCalledWith(["own", "operator", "groq", "cloudflare"] as Access[]),
    );
    expect(names()).toEqual(["Eigener Claude-Key", "Admins Claude-Key", "Groq", "Cloudflare"]);
  });

  it("moves an access down", async () => {
    const reorder = await show();

    await page.getByRole("button", { name: "Eigener Claude-Key nach unten" }).click();

    await vi.waitFor(() =>
      expect(reorder).toHaveBeenCalledWith(["operator", "own", "cloudflare", "groq"] as Access[]),
    );
  });

  it("cannot move the first access up or the last one down", async () => {
    const reorder = await show();

    const first = page.getByRole("button", { name: "Eigener Claude-Key nach oben" });
    await expect.element(first).toHaveAttribute("aria-disabled", "true");
    await first.click({ force: true });
    await page.getByRole("button", { name: "Groq nach unten" }).click({ force: true });

    expect(reorder).not.toHaveBeenCalled();
  });

  it("goes back and shows an error when saving fails", async () => {
    await show(vi.fn().mockResolvedValue({ error: "Das konnte nicht gespeichert werden." }));

    await page.getByRole("button", { name: "Groq nach oben" }).click();

    await expect.element(page.getByText("Das konnte nicht gespeichert werden.")).toBeVisible();
    expect(names()).toEqual(["Eigener Claude-Key", "Admins Claude-Key", "Cloudflare", "Groq"]);
  });

  it("moves an access by drag and drop", async () => {
    const reorder = await show();
    const items = Array.from(document.querySelectorAll("li"));
    const [first, , , last] = items;
    const transfer = new DataTransfer();

    last?.dispatchEvent(new DragEvent("dragstart", { dataTransfer: transfer, bubbles: true }));
    first?.dispatchEvent(
      new DragEvent("dragover", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );
    first?.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );

    await vi.waitFor(() =>
      expect(reorder).toHaveBeenCalledWith(["groq", "own", "operator", "cloudflare"] as Access[]),
    );
  });
});
