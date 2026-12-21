import { describe, expect, it } from "vitest";
import { providerErrorMessage } from "./search-messages";

describe("providerErrorMessage for a used up balance", () => {
  it("says the balance is used up without naming a provider", () => {
    const message = providerErrorMessage("no-credit");

    expect(message).toMatch(/Guthaben/);
    expect(message).not.toMatch(/claude|anthropic|groq|cloudflare/i);
  });
});
