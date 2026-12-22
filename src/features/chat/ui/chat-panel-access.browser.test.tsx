import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { Exchange, RetryResult, StoredResult } from "../application/history";
import { ChatPanel, type AccessChoice } from "./chat-panel";

const OPTIONS = [
  { value: "auto", label: "Automatisch" },
  { value: "own", label: "Eigener Claude-Key" },
  { value: "groq", label: "Groq" },
];

const failed: StoredResult = {
  status: "provider-error",
  reason: "rate-limited",
  understood: "Kündigung",
  rewritten: true,
  sources: [],
};
const answered: StoredResult = { ...failed, status: "no-answer", reason: "no-passage" };

async function show(
  choice: Partial<AccessChoice> = {},
  extra: {
    exchanges?: Exchange[];
    retry?: () => Promise<RetryResult>;
    canSwitchAccess?: boolean;
  } = {},
) {
  const choose = vi.fn().mockResolvedValue({});
  await render(
    <ChatPanel
      sources={[{ id: "a", name: "A.pdf" }]}
      initialExchanges={extra.exchanges ?? []}
      ask={vi.fn()}
      clear={vi.fn()}
      retry={extra.retry ?? vi.fn()}
      canSwitchAccess={extra.canSwitchAccess}
      accessChoice={{ options: OPTIONS, selected: "auto", choose, ...choice }}
    />,
  );
  return choose;
}

describe("ChatPanel choosing the access", () => {
  it("offers Auto and the active accesses, Auto selected", async () => {
    await show();

    const select = page.getByRole("combobox", { name: "KI-Anbieter" });
    await expect.element(select).toHaveValue("auto");
    await expect
      .element(select.getByRole("option", { name: "Eigener Claude-Key" }))
      .toBeInTheDocument();
    await expect.element(select.getByRole("option", { name: "Groq" })).toBeInTheDocument();
  });

  it("saves the choice on the server", async () => {
    const choose = await show();

    await page.getByRole("combobox", { name: "KI-Anbieter" }).selectOptions("groq");

    await vi.waitFor(() => expect(choose).toHaveBeenCalledWith("groq"));
    await expect.element(page.getByRole("combobox", { name: "KI-Anbieter" })).toHaveValue("groq");
  });

  it("goes back and says so when saving fails", async () => {
    await show({
      choose: vi.fn().mockResolvedValue({ error: "Das konnte nicht gespeichert werden." }),
    });

    await page.getByRole("combobox", { name: "KI-Anbieter" }).selectOptions("groq");

    await expect.element(page.getByText("Das konnte nicht gespeichert werden.")).toBeVisible();
    await expect.element(page.getByRole("combobox", { name: "KI-Anbieter" })).toHaveValue("auto");
  });

  it("offers the next access after any failure of an access picked by hand", async () => {
    const retry = vi.fn().mockResolvedValue({ status: "retried", result: answered });
    await show(
      { selected: "groq" },
      {
        exchanges: [{ id: "e1", question: "Wie lang?", result: failed }],
        retry,
        canSwitchAccess: true,
      },
    );

    await page.getByRole("button", { name: "Mit dem nächsten Zugang erneut versuchen" }).click();

    await vi.waitFor(() => expect(retry).toHaveBeenCalledWith("e1", true));
  });

  it("keeps the plain retry in Auto for a failure the next access does not fix", async () => {
    await show(
      { selected: "auto" },
      { exchanges: [{ id: "e1", question: "Wie lang?", result: failed }], canSwitchAccess: true },
    );

    await expect
      .element(page.getByRole("button", { name: "Mit dem nächsten Zugang erneut versuchen" }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  });
});

describe("ChatPanel pill of the provider", () => {
  const withHint = [
    { value: "auto", label: "Automatisch", pill: "Automatisch · Groq" },
    { value: "groq", label: "Groq" },
  ];

  it("names the first provider Automatisch asks", async () => {
    await show({ options: withHint });

    await expect.element(page.getByText("Automatisch · Groq")).toBeVisible();
  });

  it("shows only Automatisch without a provider to ask", async () => {
    await show({ options: [{ value: "auto", label: "Automatisch" }] });

    await expect.element(page.getByText("Automatisch · Groq")).not.toBeInTheDocument();
    await expect.element(page.getByText("Automatisch", { exact: true }).first()).toBeVisible();
  });

  it("shows the picked provider", async () => {
    await show({ options: withHint });

    await page.getByRole("combobox", { name: "KI-Anbieter" }).selectOptions("groq");

    await expect.element(page.getByText("Groq", { exact: true }).first()).toBeVisible();
    await expect.element(page.getByText("Automatisch · Groq")).not.toBeInTheDocument();
  });
});
