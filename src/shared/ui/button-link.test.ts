import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ButtonLink } from "./button-link";

function render(props: Parameters<typeof ButtonLink>[0]): string {
  return renderToStaticMarkup(createElement(ButtonLink, props));
}

describe("ButtonLink", () => {
  it("renders a plain link, not a button", () => {
    const html = render({ href: "/target", children: "Open" });

    expect(html).toMatch(/^<a\b/);
    expect(html).toContain('href="/target"');
    expect(html).not.toContain("type=");
    expect(html).not.toContain("role=");
  });

  it("looks like the button variant and size it is given", () => {
    const html = render({ href: "/target", variant: "outline", size: "icon", children: "Open" });

    expect(html).toContain("border-border");
    expect(html).toContain("size-11");
    expect(html).not.toContain("bg-primary");
  });

  it("passes link props through and merges the class name", () => {
    const html = render({
      href: "/target",
      "aria-label": "Open target",
      className: "mt-4",
      children: "Open",
    });

    expect(html).toContain('aria-label="Open target"');
    expect(html).toContain("mt-4");
  });
});
