import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { AccessEntry } from "../application/describe-accesses";
import { AccessList } from "./access-list";

const ENTRIES: AccessEntry[] = [
  { access: "own", usable: true, active: true },
  { access: "operator", usable: false, reason: "not-approved", active: false },
  { access: "cloudflare", usable: true, active: true },
  { access: "groq", usable: true, active: false },
];

async function show(toggle = vi.fn().mockResolvedValue({}), entries = ENTRIES) {
  await render(<AccessList entries={entries} toggle={toggle} />);
  return toggle;
}

describe("AccessList", () => {
  it("explains what the list is for", async () => {
    await show();

    await expect.element(page.getByText("von oben nach unten", { exact: false })).toBeVisible();
  });

  it("lists the accesses with their state", async () => {
    await show();

    await expect.element(page.getByRole("checkbox", { name: "Eigener Claude-Key" })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Cloudflare" })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Groq" })).not.toBeChecked();
    await expect
      .element(page.getByRole("checkbox", { name: "Admins Claude-Key" }))
      .not.toBeChecked();
  });

  it("switches an access off and on, and tells the server", async () => {
    const toggle = await show();

    await page.getByRole("checkbox", { name: "Cloudflare" }).click();
    await vi.waitFor(() => expect(toggle).toHaveBeenCalledWith("cloudflare", false));
    await expect.element(page.getByRole("checkbox", { name: "Cloudflare" })).not.toBeChecked();

    await page.getByRole("checkbox", { name: "Groq" }).click();
    await vi.waitFor(() => expect(toggle).toHaveBeenCalledWith("groq", true));
    await expect.element(page.getByRole("checkbox", { name: "Groq" })).toBeChecked();
  });

  it("does not switch on an access the user may not use, and says why", async () => {
    const toggle = await show();

    const operator = page.getByRole("checkbox", { name: "Admins Claude-Key" });
    await expect.element(operator).toHaveAttribute("aria-disabled", "true");
    await operator.click({ force: true });

    expect(toggle).not.toHaveBeenCalled();
    await expect.element(operator).not.toBeChecked();
    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent("Der Admin hat diesen Anbieter für dich nicht freigegeben.");
  });

  it("names the reason for each kind of missing access", async () => {
    await show(vi.fn(), [
      { access: "own", usable: false, reason: "no-key", active: false },
      { access: "operator", usable: false, reason: "no-operator-key", active: false },
      { access: "cloudflare", usable: true, active: true },
      { access: "groq", usable: true, active: true },
    ]);

    await page.getByRole("checkbox", { name: "Eigener Claude-Key" }).click({ force: true });
    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent("Du hast noch keinen Claude-Key gespeichert.");
  });

  it("goes back and shows an error when saving fails", async () => {
    await show(vi.fn().mockResolvedValue({ error: "Das konnte nicht gespeichert werden." }));

    await page.getByRole("checkbox", { name: "Cloudflare" }).click();

    await expect.element(page.getByText("Das konnte nicht gespeichert werden.")).toBeVisible();
    await expect.element(page.getByRole("checkbox", { name: "Cloudflare" })).toBeChecked();
  });
});
