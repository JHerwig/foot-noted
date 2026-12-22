import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { DEFAULT_ACCESS_SETTINGS } from "../domain/access";
import { AccessScopeSettings } from "./access-scope-settings";

async function show(change = vi.fn().mockResolvedValue({})) {
  await render(
    <AccessScopeSettings settings={DEFAULT_ACCESS_SETTINGS} change={change} usersHref="/users" />,
  );
  return change;
}

describe("AccessScopeSettings", () => {
  it("shows for each shared access whether it needs the approval of the admin", async () => {
    await show();

    await expect
      .element(
        page.getByRole("checkbox", { name: "Admins Claude-Key nur für freigegebene Nutzer" }),
      )
      .toBeChecked();
    await expect
      .element(page.getByRole("checkbox", { name: "Cloudflare nur für freigegebene Nutzer" }))
      .not.toBeChecked();
    await expect
      .element(page.getByRole("checkbox", { name: "Groq nur für freigegebene Nutzer" }))
      .not.toBeChecked();
  });

  it("explains the approval and links to the user screen", async () => {
    await show();

    await expect
      .element(page.getByRole("link", { name: "Nutzerverwaltung" }))
      .toHaveAttribute("href", "/users");
  });

  it("changes the scope and tells the server", async () => {
    const change = await show();

    await page.getByRole("checkbox", { name: "Groq nur für freigegebene Nutzer" }).click();
    await vi.waitFor(() => expect(change).toHaveBeenCalledWith("groq", "approved"));

    await page
      .getByRole("checkbox", { name: "Admins Claude-Key nur für freigegebene Nutzer" })
      .click();
    await vi.waitFor(() => expect(change).toHaveBeenCalledWith("operator", "all"));
  });

  it("goes back and shows an error when saving fails", async () => {
    await show(vi.fn().mockResolvedValue({ error: "Das konnte nicht gespeichert werden." }));

    await page.getByRole("checkbox", { name: "Groq nur für freigegebene Nutzer" }).click();

    await expect.element(page.getByText("Das konnte nicht gespeichert werden.")).toBeVisible();
    await expect
      .element(page.getByRole("checkbox", { name: "Groq nur für freigegebene Nutzer" }))
      .not.toBeChecked();
  });
});
