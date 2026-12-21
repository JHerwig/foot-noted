import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { UserOverview } from "../application/manage-users";
import { UsersList } from "./users-list";

function makeUser(overrides: Partial<UserOverview>): UserOverview {
  return {
    id: "u1",
    username: "anna",
    role: "user",
    isProtected: false,
    operatorKeyApproved: false,
    notebookCount: 0,
    storageBytes: 0,
    lastSignInAt: null,
    ...overrides,
  };
}

async function show(user: UserOverview) {
  await render(
    <UsersList users={[user]} setApproval={vi.fn()} setProtection={vi.fn()} remove={vi.fn()} />,
  );
}

function deleteButton(): HTMLElement | null {
  return document.querySelector<HTMLElement>('button[aria-label="anna löschen"]');
}

describe("delete button slot", () => {
  it.each([
    ["a protected user", { isProtected: true }],
    ["an admin", { role: "admin" as const }],
  ])("keeps a hidden delete button in the DOM for %s", async (_name, overrides) => {
    await show(makeUser(overrides));

    const button = deleteButton();
    expect(button).not.toBeNull();
    expect(getComputedStyle(button as HTMLElement).visibility).toBe("hidden");
    await expect
      .element(page.getByRole("button", { name: "anna löschen" }))
      .not.toBeInTheDocument();
  });

  it("shows the delete button for an ordinary user", async () => {
    await show(makeUser({}));

    expect(getComputedStyle(deleteButton() as HTMLElement).visibility).toBe("visible");
    await expect.element(page.getByRole("button", { name: "anna löschen" })).toBeVisible();
  });
});
