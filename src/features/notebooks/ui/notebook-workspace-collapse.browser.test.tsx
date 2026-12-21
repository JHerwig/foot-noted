import "@/app/globals.css";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { SOURCES_COLLAPSED_STORAGE_KEY } from "./sources-collapse";
import { NotebookWorkspace } from "./notebook-workspace";

const DESKTOP_WIDTH = 1280;
const MOBILE_WIDTH = 400;
const HEIGHT = 800;

function workspace(sourceCount = 3) {
  return (
    <NotebookWorkspace
      name="Demo"
      sourceCount={sourceCount}
      sourcesEdit={<button type="button">Quelle bearbeiten</button>}
      sourcesView={<button type="button">Quelle ansehen</button>}
      chat={<div>Verlauf</div>}
      viewer={<div>PDF</div>}
    />
  );
}

beforeEach(async () => {
  localStorage.clear();
  await page.viewport(DESKTOP_WIDTH, HEIGHT);
});

afterEach(() => localStorage.clear());

describe("NotebookWorkspace sources column", () => {
  it("is expanded when nothing is stored", async () => {
    const screen = await render(workspace());

    await expect
      .element(screen.getByRole("button", { name: "Quellen einklappen" }))
      .toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByRole("button", { name: "Quelle ansehen" })).toBeVisible();
  });

  it.each(["garbage", "", "1"])("is expanded for the invalid stored value %j", async (value) => {
    localStorage.setItem(SOURCES_COLLAPSED_STORAGE_KEY, value);
    const screen = await render(workspace());

    await expect.element(screen.getByRole("button", { name: "Quellen einklappen" })).toBeVisible();
  });

  it("collapses to a rail with the toggle and the count, without a focusable list", async () => {
    const screen = await render(workspace(7));

    await screen.getByRole("button", { name: "Quellen einklappen" }).click();

    const expand = screen.getByRole("button", { name: "Quellen ausklappen" });
    await expect.element(expand).toHaveAttribute("aria-expanded", "false");
    await expect.element(screen.getByText("7", { exact: true }).last()).toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Quelle ansehen" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Quellen bearbeiten" }))
      .not.toBeInTheDocument();
  });

  it("expands again with a second click", async () => {
    const screen = await render(workspace());

    await screen.getByRole("button", { name: "Quellen einklappen" }).click();
    await screen.getByRole("button", { name: "Quellen ausklappen" }).click();

    await expect.element(screen.getByRole("button", { name: "Quelle ansehen" })).toBeVisible();
  });

  it("stores the state so that the next notebook starts collapsed", async () => {
    const first = await render(workspace());
    await first.getByRole("button", { name: "Quellen einklappen" }).click();
    await first.unmount();

    const second = await render(workspace());

    await expect.element(second.getByRole("button", { name: "Quellen ausklappen" })).toBeVisible();
  });

  it("is operable with the keyboard", async () => {
    const screen = await render(workspace());
    const toggle = screen.getByRole("button", { name: "Quellen einklappen" });

    toggle.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(screen.getByRole("button", { name: "Quellen ausklappen" })).toBeVisible();
  });

  it("has no toggle on mobile", async () => {
    await page.viewport(MOBILE_WIDTH, HEIGHT);
    const screen = await render(workspace());

    await expect
      .element(screen.getByRole("button", { name: "Quellen einklappen" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("button", { name: /#Quellen/ })).toBeVisible();
  });
});
