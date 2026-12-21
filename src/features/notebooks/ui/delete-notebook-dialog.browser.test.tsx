import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { DeleteNotebookDialog } from "./delete-notebook-dialog";

const WARNING = "Demo für alle Admins";

async function open(props: { sharedDemo?: boolean } = {}) {
  const action = vi.fn().mockResolvedValue({ done: true });
  await render(<DeleteNotebookDialog name="Mietrecht" action={action} {...props} />);
  await page.getByRole("button", { name: "Mietrecht löschen" }).click();
  return action;
}

describe("DeleteNotebookDialog", () => {
  it("shows the normal question without a warning for an ordinary notebook", async () => {
    await open();

    await expect.element(page.getByText("Notebook löschen?")).toBeVisible();
    await expect.element(page.getByText(WARNING, { exact: false })).not.toBeInTheDocument();
  });

  it("warns about the shared demo: it belongs to all admins, users cannot copy it any more, copies stay", async () => {
    await open({ sharedDemo: true });

    const warning = page.getByRole("note");
    await expect.element(warning).toBeVisible();
    for (const phrase of [
      WARNING,
      "nicht mehr kopieren",
      "Bereits kopierte Notebooks bleiben erhalten",
    ]) {
      await expect.element(warning.getByText(phrase, { exact: false })).toBeVisible();
    }
    await expect.element(page.getByText(/unwiderruflich gelöscht/)).toBeVisible();
  });

  it("deletes only after the confirmation, also for the shared demo", async () => {
    const action = await open({ sharedDemo: true });
    expect(action).not.toHaveBeenCalled();

    await page.getByRole("button", { name: "Notebook löschen" }).click();

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it("deletes nothing when the admin cancels", async () => {
    const action = await open({ sharedDemo: true });

    await page.getByRole("button", { name: "Abbrechen" }).click();

    expect(action).not.toHaveBeenCalled();
  });
});
