import "@/app/globals.css";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { THEME_STORAGE_KEY } from "./theme";
import { HeaderThemeSwitch } from "./header-theme-switch";

const html = document.documentElement;
const themeSwitch = () =>
  page.getByRole("switch", { name: "Zwischen hellem und dunklem Design wechseln" });

afterEach(() => {
  html.classList.remove("dark");
  localStorage.removeItem(THEME_STORAGE_KEY);
});

describe("HeaderThemeSwitch", () => {
  it("is unchecked in the light theme and has an accessible name", async () => {
    await render(<HeaderThemeSwitch />);

    await expect.element(themeSwitch()).not.toBeChecked();
  });

  it("is checked in the dark theme", async () => {
    html.classList.add("dark");
    await render(<HeaderThemeSwitch />);

    await expect.element(themeSwitch()).toBeChecked();
  });

  it("switches the theme and stores the choice on click", async () => {
    await render(<HeaderThemeSwitch />);

    await themeSwitch().click();

    expect(html.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("can be operated with the keyboard", async () => {
    await render(<HeaderThemeSwitch />);

    await userEvent.tab();
    await expect.element(themeSwitch()).toHaveFocus();
    await userEvent.keyboard(" ");

    expect(html.classList.contains("dark")).toBe(true);
  });
});
