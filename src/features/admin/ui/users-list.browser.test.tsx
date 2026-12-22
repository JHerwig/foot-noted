import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { ListNotebooksResult } from "../application/manage-notebooks";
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
        "Freigabe erteilen: Der User darf alle KI-Anbieter nutzen, die nur für freigegebene Nutzer gelten.",
      );
    await expect.element(button).toHaveAttribute("aria-describedby");
  });

  it("explains what withdrawing the approval does", async () => {
    await show({ operatorKeyApproved: true });

    focusButton("Freigabe für anna entziehen");

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent(
        "Freigabe entziehen: Der User verliert sofort alle KI-Anbieter, die nur für freigegebene Nutzer gelten.",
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

const notebook = {
  id: "44444444-4444-4444-8444-444444444444",
  number: 1,
  sourceCount: 2,
  storageBytes: 2048,
  lastQuestionAt: new Date("2026-03-01T10:00:00Z"),
};

async function showWithNotebooks(
  load: () => Promise<ListNotebooksResult>,
  remove = vi.fn().mockResolvedValue({ done: true }),
  overrides: Partial<UserOverview> = {},
) {
  await render(
    <UsersList
      users={[{ ...user, ...overrides }]}
      setApproval={vi.fn()}
      setProtection={vi.fn()}
      remove={vi.fn()}
      notebooks={{ load, remove }}
    />,
  );
}

describe("UsersList notebooks", () => {
  it("shows a line per notebook with numbers and a date after opening it", async () => {
    await showWithNotebooks(async () => ({ status: "ok", notebooks: [notebook] }));

    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();

    await expect.element(page.getByText("Notebook 1", { exact: true })).toBeVisible();
    await expect
      .element(page.getByText("2 Quellen · 2,0 KB · letzte Frage 1.3.2026"))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Notebooks von anna ausblenden" }))
      .toHaveAttribute("aria-expanded", "true");
  });

  it("shows a dash without a question", async () => {
    await showWithNotebooks(async () => ({
      status: "ok",
      notebooks: [{ ...notebook, lastQuestionAt: null }],
    }));

    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();

    await expect.element(page.getByText("2 Quellen · 2,0 KB · letzte Frage –")).toBeVisible();
  });

  it("says so when the user has no notebooks", async () => {
    await showWithNotebooks(async () => ({ status: "ok", notebooks: [] }));

    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();

    await expect.element(page.getByText("Dieser User hat keine Notebooks.")).toBeVisible();
  });

  it("shows a loading state while the notebooks are read", async () => {
    await showWithNotebooks(() => new Promise<ListNotebooksResult>(() => {}));

    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();

    await expect.element(page.getByRole("status")).toHaveTextContent("Notebooks werden geladen …");
  });

  it("shows an error with a retry that loads again", async () => {
    const load = vi
      .fn<() => Promise<ListNotebooksResult>>()
      .mockResolvedValueOnce({ status: "unavailable" })
      .mockResolvedValueOnce({ status: "ok", notebooks: [notebook] });
    await showWithNotebooks(load);

    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();
    await expect
      .element(page.getByText("Die Notebooks konnten nicht geladen werden."))
      .toBeVisible();
    await page.getByRole("button", { name: "Erneut versuchen" }).click();

    await expect.element(page.getByText("Notebook 1")).toBeVisible();
  });

  it("offers no notebooks for an admin", async () => {
    await showWithNotebooks(async () => ({ status: "ok", notebooks: [] }), undefined, {
      role: "admin",
    });

    expect(page.getByRole("button", { name: /Notebooks von/ }).elements()).toHaveLength(0);
  });

  it("deletes a notebook only after the confirmation, which works by keyboard", async () => {
    const remove = vi.fn().mockResolvedValue({ done: true });
    const load = vi
      .fn<() => Promise<ListNotebooksResult>>()
      .mockResolvedValueOnce({ status: "ok", notebooks: [notebook] })
      .mockResolvedValueOnce({ status: "ok", notebooks: [] });
    await showWithNotebooks(load, remove);
    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();

    await page.getByRole("button", { name: "Notebook 1 von anna löschen" }).click();
    expect(remove).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Abbrechen" }).click();
    expect(remove).not.toHaveBeenCalled();
    await page.getByRole("button", { name: "Notebook 1 von anna löschen" }).click();
    (page.getByRole("button", { name: "Notebook löschen" }).element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByText("Dieser User hat keine Notebooks.")).toBeVisible();
    expect(remove).toHaveBeenCalledWith(notebook.id);
  });
});
