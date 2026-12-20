import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ZoomControls } from "./zoom-controls";

const TOUCH_TARGET_PX = 44;

function controls(zoom: number) {
  const onStep = vi.fn();
  const onZoomChange = vi.fn();
  return {
    onStep,
    onZoomChange,
    element: <ZoomControls zoom={zoom} onStep={onStep} onZoomChange={onZoomChange} />,
  };
}

describe("ZoomControls", () => {
  it("shows the zoom in percent", async () => {
    const screen = await render(controls(1.5).element);

    await expect.element(screen.getByText("150 %")).toBeVisible();
    await expect.element(screen.getByRole("slider", { name: "Zoom" })).toHaveValue("150");
  });

  it("zooms by one step with the minus and the plus button", async () => {
    const { element, onStep } = controls(1.5);
    const screen = await render(element);

    await screen.getByRole("button", { name: "Vergrößern" }).click();
    await screen.getByRole("button", { name: "Verkleinern" }).click();

    expect(onStep.mock.calls).toEqual([[1], [-1]]);
  });

  it("disables the minus button at 100 % and the plus button at 300 %", async () => {
    const low = await render(controls(1).element);
    await expect.element(low.getByRole("button", { name: "Verkleinern" })).toBeDisabled();
    await expect.element(low.getByRole("button", { name: "Vergrößern" })).toBeEnabled();
    await low.unmount();

    const high = await render(controls(3).element);
    await expect.element(high.getByRole("button", { name: "Vergrößern" })).toBeDisabled();
    await expect.element(high.getByRole("button", { name: "Verkleinern" })).toBeEnabled();
  });

  it("changes the zoom with the arrow keys of the slider in steps of 25 %", async () => {
    const { element, onZoomChange } = controls(1);
    const screen = await render(element);

    screen.getByRole("slider", { name: "Zoom" }).element().focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(onZoomChange).toHaveBeenCalledWith(1.25);
  });

  it("has touch targets of at least 44 px", async () => {
    const screen = await render(controls(2).element);

    for (const element of [
      screen.getByRole("button", { name: "Verkleinern" }).element(),
      screen.getByRole("button", { name: "Vergrößern" }).element(),
      screen.getByRole("slider", { name: "Zoom" }).element(),
    ]) {
      expect(element.getBoundingClientRect().height).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
    }
    expect(
      screen.getByRole("button", { name: "Verkleinern" }).element().getBoundingClientRect().width,
    ).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
  });
});
