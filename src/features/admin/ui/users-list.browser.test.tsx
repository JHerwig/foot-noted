import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { UserOverview } from "../application/manage-users";
import { UsersList } from "./users-list";

const user: UserOverview = {
  id: "11111111-1111-4111-8111-111111111111",
  username: "anna",
  role: "user",
  isProtected: false,
  operatorKeyApproved: false,
  notebookCount: 2,
  storageBytes: 2048,
  lastSignInAt: null,
};

function focusButton(name: string) {
  (page.getByRole("button", { name }).element() as HTMLElement).focus();
}

async function show(overrides: Partial<UserOverview> = {}) {
  await render(
    <UsersList
      users={[{ ...user, ...overrides }]}
      setApproval={vi.fn()}
      setProtection={vi.fn()}
      remove={vi.fn()}
    />,
  );
}

describe("UsersList tooltips", () => {
  it("explains what granting the approval does", async () => {
    await show();

    const button = page.getByRole("button", { name: "Freigabe für anna erteilen" });
    focusButton("Freigabe für anna erteilen");

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "Freigabe erteilen: Der User darf alle Zugänge nutzen, die auf „nur per User-Freigabe“ stehen.",
      );
    await expect.element(button).toHaveAttribute("aria-describedby");
  });

  it("explains what withdrawing the approval does", async () => {
    await show({ operatorKeyApproved: true });

    focusButton("Freigabe für anna entziehen");

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "Freigabe entziehen: Der User verliert sofort alle Zugänge, die auf „nur per User-Freigabe“ stehen.",
      );
  });

  it("explains the protection, also when it is set", async () => {
    await show();
    focusButton("anna schützen");
    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "Schützen: Der User kann Passwort und E-Mail-Adresse nicht mehr ändern und nicht gelöscht werden.",
      );
  });

  it("explains how to lift the protection", async () => {
    await show({ isProtected: true });

    focusButton("Schutz für anna aufheben");

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "Schutz aufheben: Der User kann Passwort und E-Mail-Adresse wieder ändern und gelöscht werden.",
      );
  });

  it("explains the deletion and that it asks first", async () => {
    await show();

    focusButton("anna löschen");

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "User löschen: Entfernt das Konto mit allen Notebooks, Quellen und Dateien. Du bestätigst vorher.",
      );
  });

  it("opens a tooltip on keyboard focus", async () => {
    await show();

    focusButton("anna schützen");

    await expect.element(page.getByRole("tooltip")).toBeInTheDocument();
  });
});
