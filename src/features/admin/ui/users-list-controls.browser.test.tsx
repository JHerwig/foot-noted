import "@/app/globals.css";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { ListNotebooksResult, NotebookOverview } from "../application/manage-notebooks";
import type { UserOverview } from "../application/manage-users";
import { UsersList } from "./users-list";

function makeUser(name: string, overrides: Partial<UserOverview> = {}): UserOverview {
  return {
    id: name,
    username: name,
    role: "user",
    isProtected: false,
    operatorKeyApproved: false,
    notebookCount: 0,
    storageBytes: 0,
    lastSignInAt: null,
    ...overrides,
  };
}

async function show(users: UserOverview[], load?: () => Promise<ListNotebooksResult>) {
  await render(
    <UsersList
      users={users}
      setApproval={vi.fn()}
      setProtection={vi.fn()}
      remove={vi.fn()}
      notebooks={load ? { load, remove: vi.fn() } : undefined}
    />,
  );
}

function shownNames(): string[] {
  return page
    .getByRole("list", { name: "User", exact: true })
    .getByRole("listitem")
    .elements()
    .map((item) => item.querySelector("span")?.textContent?.trim() ?? "");
}

function focus(name: string | RegExp) {
  (page.getByRole("button", { name }).element() as HTMLElement).focus();
}

afterEach(() => {
  window.history.replaceState(null, "", window.location.pathname);
});

const trio = [
  makeUser("carla", { notebookCount: 1, storageBytes: 300, operatorKeyApproved: true }),
  makeUser("anna", { notebookCount: 3, storageBytes: 100 }),
  makeUser("berta", { notebookCount: 2, storageBytes: 200, isProtected: true }),
];

describe("UsersList sorting", () => {
  it("starts sorted by nickname and marks the active sorting", async () => {
    await show(trio);

    expect(shownNames()).toEqual(["anna", "berta", "carla"]);
    await expect
      .element(page.getByRole("button", { name: "Nickname sortieren, aktuell aufsteigend" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("sorts by a column by keyboard and flips the direction on the second press", async () => {
    await show(trio);

    focus("Speicher sortieren");
    await userEvent.keyboard("{Enter}");
    expect(shownNames()).toEqual(["anna", "berta", "carla"]);
    focus(/Speicher sortieren/);
    await userEvent.keyboard("{Enter}");

    expect(shownNames()).toEqual(["carla", "berta", "anna"]);
    await expect
      .element(page.getByRole("button", { name: "Speicher sortieren, aktuell absteigend" }))
      .toBeVisible();
  });

  it("keeps the sorting in the URL", async () => {
    await show(trio);

    await page.getByRole("button", { name: "Notebooks sortieren" }).click();

    expect(window.location.search).toBe("?sort=notebooks");
  });

  it("restores the sorting from the URL and ignores invalid values", async () => {
    window.history.replaceState(null, "", "?sort=storage&dir=desc&page=abc&approved=maybe");

    await show(trio);

    expect(shownNames()).toEqual(["carla", "berta", "anna"]);
    await expect.element(page.getByRole("combobox", { name: "Freigegeben" })).toHaveValue("all");
  });
});

describe("UsersList filters", () => {
  it("filters by nickname while typing", async () => {
    await show(trio);

    await userEvent.type(page.getByRole("searchbox", { name: "Nickname" }), "ER");

    expect(shownNames()).toEqual(["berta"]);
    expect(window.location.search).toBe("?q=ER");
    await expect.element(page.getByText("1 von 3 Usern")).toBeVisible();
  });

  it("filters by approval and by protection, alone and combined", async () => {
    await show(trio);

    await page.getByRole("combobox", { name: "Freigegeben" }).selectOptions("yes");
    expect(shownNames()).toEqual(["carla"]);
    await page.getByRole("combobox", { name: "Freigegeben" }).selectOptions("no");
    await page.getByRole("combobox", { name: "Geschützt" }).selectOptions("yes");

    expect(shownNames()).toEqual(["berta"]);
  });

  it("says that no user matches and resets the filters on request", async () => {
    await show(trio);
    await page.getByRole("combobox", { name: "Freigegeben" }).selectOptions("yes");
    await page.getByRole("combobox", { name: "Geschützt" }).selectOptions("yes");

    await expect.element(page.getByText("Kein User passt zu den Filtern.")).toBeVisible();
    await page.getByRole("button", { name: "Filter zurücksetzen" }).click();

    expect(shownNames()).toEqual(["anna", "berta", "carla"]);
    expect(window.location.search).toBe("");
  });

  it("says so when there are no users at all, without a reset", async () => {
    await show([]);

    await expect.element(page.getByText("Es gibt noch keine User.")).toBeVisible();
    expect(page.getByRole("button", { name: "Filter zurücksetzen" }).elements()).toHaveLength(0);
  });

  it("counts the users", async () => {
    await show(trio);

    await expect.element(page.getByText("3 User", { exact: true })).toBeVisible();
  });
});

describe("UsersList pagination", () => {
  const many = Array.from({ length: 12 }, (_, index) =>
    makeUser(`user${String(index).padStart(2, "0")}`),
  );

  it("shows 10 users per page and pages by keyboard", async () => {
    await show(many);

    expect(shownNames()).toHaveLength(10);
    await expect.element(page.getByText("Seite 1 von 2")).toBeVisible();
    focus("Weiter");
    await userEvent.keyboard("{Enter}");

    expect(shownNames()).toEqual(["user10", "user11"]);
    expect(window.location.search).toBe("?page=2");
    await expect.element(page.getByRole("button", { name: "Weiter" })).toBeDisabled();
    await page.getByRole("button", { name: "Zurück" }).click();
    expect(shownNames()).toHaveLength(10);
  });

  it("restores the page from the URL", async () => {
    window.history.replaceState(null, "", "?page=2");

    await show(many);

    expect(shownNames()).toEqual(["user10", "user11"]);
  });

  it("offers no pagination for a single page", async () => {
    await show(trio, async () => ({ status: "ok", notebooks: [] }));

    expect(page.getByRole("navigation", { name: "Seiten" }).elements()).toHaveLength(0);
  });

  it("goes back to the first page when a filter changes", async () => {
    window.history.replaceState(null, "", "?page=2");
    await show(many);

    await userEvent.type(page.getByRole("searchbox", { name: "Nickname" }), "user0");

    expect(shownNames()).toHaveLength(10);
    expect(window.location.search).toBe("?q=user0");
  });
});

describe("UsersList notebook sorting", () => {
  const notebook = (number: number, overrides: Partial<NotebookOverview>): NotebookOverview => ({
    id: `nb${number}`,
    number,
    sourceCount: 1,
    storageBytes: 1024,
    lastQuestionAt: null,
    ...overrides,
  });
  const notebooks = [
    notebook(1, { sourceCount: 5 }),
    notebook(2, { sourceCount: 1, lastQuestionAt: new Date("2026-03-01T10:00:00Z") }),
    notebook(3, { sourceCount: 3, lastQuestionAt: new Date("2026-04-01T10:00:00Z") }),
  ];

  function notebookNumbers(): string[] {
    return page
      .getByRole("list", { name: "Notebooks von anna" })
      .getByRole("listitem")
      .elements()
      .map((item) => item.querySelector("span span")?.textContent ?? "");
  }

  async function open() {
    await show([makeUser("anna")], async () => ({ status: "ok", notebooks }));
    await page.getByRole("button", { name: "Notebooks von anna anzeigen" }).click();
  }

  it("shows the newest question first and notebooks without a question last", async () => {
    await open();

    await expect.element(page.getByText("Notebook 3")).toBeVisible();
    expect(notebookNumbers()).toEqual(["Notebook 3", "Notebook 2", "Notebook 1"]);
  });

  it("sorts the rows by sources by keyboard and keeps it in the URL", async () => {
    await open();

    const group = page.getByRole("group", { name: "Notebooks von anna sortieren" });
    (group.getByRole("button", { name: "Quellen sortieren" }).element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");

    expect(notebookNumbers()).toEqual(["Notebook 2", "Notebook 3", "Notebook 1"]);
    expect(window.location.search).toBe("?nbSort=sources&nbDir=asc");
  });
});
