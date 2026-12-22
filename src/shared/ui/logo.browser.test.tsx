import "@/app/globals.css";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Logo } from "./logo";

const DARK_CLASS = "dark";

afterEach(() => {
  document.documentElement.classList.remove(DARK_CLASS);
});

function logoSources(container: Element) {
  return Array.from(container.querySelectorAll("img")).map((img) => img.getAttribute("src"));
}

function displays(container: Element) {
  return Array.from(container.querySelectorAll("img")).map((img) => getComputedStyle(img).display);
}

describe.each([
  { variant: "inline", light: "einzeilig-light", dark: "einzeilig-dark" },
  { variant: "square", light: "quadratisch-light", dark: "quadratisch-dark" },
] as const)("Logo $variant", ({ variant, light, dark }) => {
  it("renders both theme variants", async () => {
    const { container } = await render(<Logo variant={variant} />);

    const sources = logoSources(container).join(" ");
    expect(sources).toContain(`foot-noted-${light}.svg`);
    expect(sources).toContain(`foot-noted-${dark}.svg`);
  });

  it("is named foot-noted exactly once", async () => {
    await render(<Logo variant={variant} />);

    await expect.element(page.getByRole("img", { name: "foot-noted" })).toBeInTheDocument();
    expect(page.getByRole("img", { name: "foot-noted" }).elements()).toHaveLength(1);
  });

  it("shows only the light variant in the light theme", async () => {
    const { container } = await render(<Logo variant={variant} />);

    const [light, dark] = displays(container);
    expect(light).not.toBe("none");
    expect(dark).toBe("none");
  });

  it("shows only the dark variant in the dark theme", async () => {
    document.documentElement.classList.add(DARK_CLASS);
    const { container } = await render(<Logo variant={variant} />);

    const [light, dark] = displays(container);
    expect(light).toBe("none");
    expect(dark).not.toBe("none");
  });
});
