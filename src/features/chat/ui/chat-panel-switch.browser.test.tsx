import "@/app/globals.css";
import { describe, expect, it, vi, type Mock } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { ProviderFailure } from "../application/answer-question";
import type { Exchange, RetryResult, StoredResult } from "../application/history";
import { ChatPanel } from "./chat-panel";

const SWITCH_LABEL = "Mit dem nächsten Zugang erneut versuchen";

const failed = (reason: ProviderFailure): StoredResult => ({
  status: "provider-error",
  reason,
  understood: "Kündigung",
  rewritten: true,
  sources: [],
});

const answered: StoredResult = {
  status: "answered",
  answers: [
    {
      text: "Drei Monate.",
      citations: [{ sourceId: "a", sourceName: "A.pdf", pageNumber: 1, quote: "drei Monate" }],
    },
  ],
  understood: "Kündigung",
  rewritten: true,
  sources: [],
};

async function show(
  reason: ProviderFailure,
  options: {
    canSwitchAccess?: boolean;
    retry?: Mock<(id: string, switchAccess?: boolean) => Promise<RetryResult>>;
  } = {},
) {
  const retry =
    options.retry ??
    vi.fn().mockResolvedValue({ status: "retried", result: answered } as RetryResult);
  const exchanges: Exchange[] = [{ id: "e1", question: "Wie lang?", result: failed(reason) }];
  await render(
    <ChatPanel
      sources={[{ id: "a", name: "A.pdf" }]}
      initialExchanges={exchanges}
      ask={vi.fn()}
      clear={vi.fn()}
      retry={retry}
      canSwitchAccess={options.canSwitchAccess}
    />,
  );
  return retry;
}

describe("ChatPanel switching the access", () => {
  it.each<ProviderFailure>(["no-credit", "invalid-key"])(
    "offers the next access after %s and asks again with it",
    async (reason) => {
      const retry = await show(reason, { canSwitchAccess: true });

      await page.getByRole("button", { name: SWITCH_LABEL }).click();

      await vi.waitFor(() => expect(retry).toHaveBeenCalledWith("e1", true));
      await expect.element(page.getByText("Drei Monate.")).toBeVisible();
    },
  );

  it("offers nothing to a user without another access", async () => {
    await show("no-credit", { canSwitchAccess: false });

    await expect.element(page.getByText(/Guthaben deines KI-Zugangs/)).toBeVisible();
    await expect.element(page.getByRole("button", { name: SWITCH_LABEL })).not.toBeInTheDocument();
  });

  it("keeps the plain retry for a failure another access would not change", async () => {
    const retry = await show("rate-limited", { canSwitchAccess: true });

    await expect.element(page.getByRole("button", { name: SWITCH_LABEL })).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Erneut versuchen", exact: true }).click();

    await vi.waitFor(() => expect(retry).toHaveBeenCalledWith("e1", undefined));
  });
});
