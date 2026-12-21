import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Tooltip } from "./tooltip";

const LONG_PRESS_WAIT_MS = 700;

function touch(element: Element, type: "touchstart" | "touchend") {
  const point = new Touch({ identifier: 1, target: element, clientX: 5, clientY: 5 });
  element.dispatchEvent(
    new TouchEvent(type, {
      bubbles: true,
      cancelable: true,
      touches: type === "touchstart" ? [point] : [],
      changedTouches: [point],
    }),
  );
}

async function show(onClick = vi.fn()) {
  await render(
    <Tooltip content="Beschreibung">
      <button type="button" onClick={onClick}>
        Aktion
      </button>
    </Tooltip>,
  );
  return { button: page.getByRole("button", { name: "Aktion" }).element() as HTMLElement, onClick };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Tooltip on touch", () => {
  it("opens on a long press and does not run the action on release", async () => {
    const { button, onClick } = await show();

    touch(button, "touchstart");
    await wait(LONG_PRESS_WAIT_MS);
    touch(button, "touchend");
    button.click();

    await expect.element(page.getByRole("tooltip")).toHaveTextContent("Beschreibung");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("runs the action on a short tap and shows no tooltip", async () => {
    const { button, onClick } = await show();

    touch(button, "touchstart");
    touch(button, "touchend");
    button.click();
    await wait(LONG_PRESS_WAIT_MS);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(page.getByRole("tooltip").elements()).toHaveLength(0);
  });

  it("stays open after the long press until Esc", async () => {
    const { button } = await show();

    touch(button, "touchstart");
    await wait(LONG_PRESS_WAIT_MS);
    touch(button, "touchend");
    await wait(LONG_PRESS_WAIT_MS);
    await expect.element(page.getByRole("tooltip")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
  });
});
