import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import type { NotebookFormState } from "./notebook-form-state";
import { DemoCard } from "./demo-card";

const LABEL = "Demo Notebook für alle anlegen";
const PENDING = "Wird angelegt …";

describe("DemoCard", () => {
  it("offers its action as a button with the given label", async () => {
    const screen = await render(
      <DemoCard label={LABEL} pendingLabel={PENDING} action={vi.fn().mockResolvedValue({})} />,
    );

    await expect.element(screen.getByRole("button", { name: LABEL })).toBeEnabled();
  });

  it("runs the action when the button is chosen", async () => {
    const action = vi.fn().mockResolvedValue({});
    const screen = await render(<DemoCard label={LABEL} pendingLabel={PENDING} action={action} />);

    await screen.getByRole("button", { name: LABEL }).click();

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it("blocks a second click while the action runs", async () => {
    let finish: (state: NotebookFormState) => void = () => undefined;
    const action = vi.fn(() => new Promise<NotebookFormState>((resolve) => (finish = resolve)));
    const screen = await render(<DemoCard label={LABEL} pendingLabel={PENDING} action={action} />);

    await screen.getByRole("button", { name: LABEL }).click();

    await expect.element(screen.getByRole("button", { name: /wird angelegt/i })).toBeDisabled();
    finish({});
    await expect.element(screen.getByRole("button", { name: LABEL })).toBeEnabled();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("explains an error and lets the user try again", async () => {
    const action = vi
      .fn()
      .mockResolvedValueOnce({ formError: "Das Demo-Notebook konnte nicht angelegt werden." })
      .mockResolvedValueOnce({});
    const screen = await render(<DemoCard label={LABEL} pendingLabel={PENDING} action={action} />);

    await screen.getByRole("button", { name: LABEL }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Das Demo-Notebook konnte nicht angelegt werden.");
    await screen.getByRole("button", { name: LABEL }).click();
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  });

  it("has a dashed border and no filled background, like a place for a notebook", async () => {
    const screen = await render(
      <DemoCard label={LABEL} pendingLabel={PENDING} action={vi.fn().mockResolvedValue({})} />,
    );

    const card = screen.getByTestId("demo-card").element();
    const style = getComputedStyle(card);

    expect(style.borderStyle).toBe("dashed");
    expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });
});
