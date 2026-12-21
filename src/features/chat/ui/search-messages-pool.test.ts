import { describe, expect, it } from "vitest";
import { providerErrorMessage } from "./search-messages";

describe("message for an empty shared pool", () => {
  it("names the shared quota and is not the message for a provider limit", () => {
    expect(providerErrorMessage("pool-empty")).toMatch(/gemeinsame Token-Kontingent/);
    expect(providerErrorMessage("pool-empty")).not.toBe(providerErrorMessage("rate-limited"));
  });
});
