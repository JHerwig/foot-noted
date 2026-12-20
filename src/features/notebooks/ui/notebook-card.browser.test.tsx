import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { Notebook } from "../application/notebooks";
import { NotebookCard } from "./notebook-card";

const notebook: Notebook = {
  id: "notebook-1",
  name: "Steuer 2025",
  sourceCount: 3,
  questionCount: 5,
};

describe("NotebookCard", () => {
  it("shows the counts and the storage and links to the notebook", async () => {
    const screen = await render(
      <NotebookCard
        notebook={notebook}
        storageBytes={2_097_152}
        renameAction={vi.fn()}
        deleteAction={vi.fn()}
      />,
    );

    await expect.element(screen.getByText("3 Quellen · 5 Fragen")).toBeVisible();
    await expect.element(screen.getByText("2 MB")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Steuer 2025 öffnen" }))
      .toHaveAttribute("href", "/notebooks/notebook-1");
  });

  it("shows the error that the rename action returns", async () => {
    const renameAction = vi.fn().mockResolvedValue({ formError: "Name schon vergeben." });
    const screen = await render(
      <NotebookCard notebook={notebook} renameAction={renameAction} deleteAction={vi.fn()} />,
    );

    await screen.getByRole("button", { name: /umbenennen/i }).click();
    await page.getByRole("textbox").fill("Steuer 2026");
    await page.getByRole("button", { name: /speichern/i }).click();

    await expect.element(page.getByText("Name schon vergeben.")).toBeVisible();
    expect(renameAction).toHaveBeenCalledOnce();
  });

  it.each(["shared", "copy"] as const)(
    "marks a demo notebook of the kind %s with a badge",
    async (demoKind) => {
      const screen = await render(
        <NotebookCard
          notebook={{ ...notebook, demoKind }}
          renameAction={vi.fn()}
          deleteAction={vi.fn()}
        />,
      );

      await expect.element(screen.getByText("Demo", { exact: true })).toBeVisible();
    },
  );

  it("shows no badge for an ordinary notebook", async () => {
    const screen = await render(
      <NotebookCard notebook={notebook} renameAction={vi.fn()} deleteAction={vi.fn()} />,
    );

    await expect.element(screen.getByText("Demo", { exact: true })).not.toBeInTheDocument();
  });

  it.each([
    ["narrow phone", 393],
    ["desktop", 1280],
  ])("makes rename and delete a comfortable touch target on a %s", async (_label, width) => {
    await page.viewport(width, 851);
    const screen = await render(
      <NotebookCard notebook={notebook} renameAction={vi.fn()} deleteAction={vi.fn()} />,
    );

    for (const name of ["Steuer 2025 umbenennen", "Steuer 2025 löschen"]) {
      const box = screen.getByRole("button", { name }).element().getBoundingClientRect();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
});
