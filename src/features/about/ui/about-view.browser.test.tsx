import "@/app/globals.css";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import type { AboutData } from "../domain/about-data";
import { AboutView } from "./about-view";

const data: AboutData = {
  commit: "abcdef1",
  builtOn: "2026-12-21",
  libraries: [
    { name: "react", version: "19.3.1", license: "MIT" },
    { name: "mystery", version: "0.1.0", license: null },
  ],
};

describe("AboutView", () => {
  it("shows the shortened commit and the build date", async () => {
    const screen = await render(<AboutView data={data} />);

    await expect.element(screen.getByText("abcdef1")).toBeVisible();
    await expect.element(screen.getByText("21.12.2026")).toBeVisible();
  });

  it("lists every library with version and license", async () => {
    const screen = await render(<AboutView data={data} />);

    await expect.element(screen.getByText("react")).toBeVisible();
    await expect.element(screen.getByText("19.3.1 · MIT")).toBeVisible();
    await expect.element(screen.getByText("0.1.0 · unbekannt")).toBeVisible();
  });

  it("states an unknown commit instead of leaving it blank", async () => {
    const screen = await render(<AboutView data={{ ...data, commit: null }} />);

    await expect.element(screen.getByText("unbekannt").first()).toBeVisible();
  });

  it("shows an empty state without libraries", async () => {
    const screen = await render(<AboutView data={{ ...data, libraries: [] }} />);

    await expect.element(screen.getByText("Keine Bibliotheken gefunden.")).toBeVisible();
  });

  it("shows an error with a retry option when the data is missing", async () => {
    const screen = await render(<AboutView data={null} />);

    await expect.element(screen.getByRole("alert")).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Erneut versuchen" })).toBeVisible();
  });
});

describe("AboutView source link", () => {
  it("links to the repository and opens it in a new tab", async () => {
    const screen = await render(<AboutView data={data} />);

    const link = screen.getByRole("link", { name: /github\.com\/JHerwig\/foot-noted/ });

    await expect.element(link).toHaveAttribute("href", "https://github.com/JHerwig/foot-noted/");
    await expect.element(link).toHaveAttribute("target", "_blank");
    await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("names the full URL and the new tab for assistive technology", async () => {
    const screen = await render(<AboutView data={data} />);

    await expect
      .element(screen.getByRole("link", { name: /^https:\/\/github\.com\/JHerwig\/foot-noted\//i }))
      .toHaveAccessibleName(/öffnet in neuem Tab/);
  });

  it("labels the source row", async () => {
    const screen = await render(<AboutView data={data} />);

    await expect.element(screen.getByText("Quellcode", { exact: true })).toBeVisible();
  });
});
