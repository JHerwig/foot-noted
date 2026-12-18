import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { Tooltip } from "./tooltip";

// Tooltip itself uses no hooks, so it can be called directly instead of passing children as a prop.
function render(buttonProps: Parameters<typeof Button>[0]): string {
  return renderToStaticMarkup(
    Tooltip({ content: "In Entwicklung...", children: createElement(Button, buttonProps) }),
  );
}

describe("Tooltip", () => {
  it("renders its trigger and keeps the text hidden until it is opened", () => {
    const html = render({ type: "button", children: "Registrieren" });

    expect(html).toContain("Registrieren");
    expect(html).not.toContain("In Entwicklung...");
  });

  it("keeps a disabled trigger focusable by using aria-disabled", () => {
    const html = render({
      type: "button",
      disabled: true,
      focusableWhenDisabled: true,
      children: "Registrieren",
    });

    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/\sdisabled(=|\s|>)/);
  });
});
