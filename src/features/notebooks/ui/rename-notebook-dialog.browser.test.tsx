import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { RenameNotebookDialog } from "./rename-notebook-dialog";

const SWITCH = "Als Demo verwenden";

async function open(props: Partial<React.ComponentProps<typeof RenameNotebookDialog>> = {}) {
  const action = vi.fn().mockResolvedValue({ done: true });
  await render(<RenameNotebookDialog name="Mietrecht" action={action} {...props} />);
  await page.getByRole("button", { name: "Mietrecht umbenennen" }).click();
  return action;
}

const sentForm = (action: ReturnType<typeof vi.fn>) =>
  Object.fromEntries((action.mock.calls[0]?.[1] as FormData).entries());

describe("RenameNotebookDialog with the demo switch", () => {
  it("has no switch for somebody who does not decide about the demo", async () => {
    await open();

    await expect.element(page.getByRole("switch", { name: SWITCH })).not.toBeInTheDocument();
  });

  it.each([
    [false, "false"],
    [true, "true"],
  ])("shows the switch of a notebook with demo status %s", async (initial, checked) => {
    await open({ demoSwitch: { initial } });

    await expect
      .element(page.getByRole("switch", { name: SWITCH }))
      .toHaveAttribute("aria-checked", checked);
  });

  it("saves name and switch at once when there is no other demo to swap", async () => {
    const action = await open({ demoSwitch: { initial: false } });

    await page.getByRole("switch", { name: SWITCH }).click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(sentForm(action)).toMatchObject({ name: "Mietrecht", demo: "on" });
    expect(sentForm(action)).not.toHaveProperty("replace");
  });

  it("asks before it swaps the demo, names the old one and then saves with the permission", async () => {
    const action = await open({ demoSwitch: { initial: false, otherDemoName: "Altes Demo" } });

    await page.getByRole("switch", { name: SWITCH }).click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await expect.element(page.getByText("Demo tauschen?")).toBeVisible();
    await expect.element(page.getByText(/Altes Demo/)).toBeVisible();
    expect(action).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Tauschen" }).click();
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(sentForm(action)).toMatchObject({ demo: "on", replace: "true" });
  });

  it("asks before it takes the demo back and says what users lose", async () => {
    const action = await open({ demoSwitch: { initial: true } });

    await page.getByRole("switch", { name: SWITCH }).click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await expect.element(page.getByText("Demo zurücknehmen?")).toBeVisible();
    await expect.element(page.getByText(/keine Demo mehr/)).toBeVisible();
    await page.getByRole("button", { name: "Ausschalten" }).click();
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(sentForm(action)).toMatchObject({ demo: "off" });
  });

  it("changes nothing when the admin goes back from the question", async () => {
    const action = await open({ demoSwitch: { initial: true } });
    await page.getByRole("textbox").fill("Anderer Name");
    await page.getByRole("switch", { name: SWITCH }).click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await page.getByRole("button", { name: "Zurück" }).click();

    expect(action).not.toHaveBeenCalled();
    await expect.element(page.getByRole("textbox")).toHaveValue("Anderer Name");
    await expect
      .element(page.getByRole("switch", { name: SWITCH }))
      .toHaveAttribute("aria-checked", "false");
  });

  it("asks nothing when the switch stays as it was", async () => {
    const action = await open({ demoSwitch: { initial: true } });

    await page.getByRole("textbox").fill("Neuer Name");
    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(sentForm(action)).toMatchObject({ name: "Neuer Name", demo: "on" });
  });

  it("shows the error of the action and keeps the dialog open", async () => {
    const action = vi.fn().mockResolvedValue({ formError: "Das ging schief." });
    await render(
      <RenameNotebookDialog name="Mietrecht" action={action} demoSwitch={{ initial: false }} />,
    );
    await page.getByRole("button", { name: "Mietrecht umbenennen" }).click();
    await page.getByRole("switch", { name: SWITCH }).click();

    await page.getByRole("button", { name: "Speichern", exact: true }).click();

    await expect.element(page.getByText("Das ging schief.")).toBeVisible();
    await expect.element(page.getByRole("switch", { name: SWITCH })).toBeVisible();
  });

  it("starts anew after cancelling", async () => {
    await open({ demoSwitch: { initial: false } });
    await page.getByRole("switch", { name: SWITCH }).click();

    await page.getByRole("button", { name: "Abbrechen" }).click();
    await page.getByRole("button", { name: "Mietrecht umbenennen" }).click();

    await expect
      .element(page.getByRole("switch", { name: SWITCH }))
      .toHaveAttribute("aria-checked", "false");
  });
});
