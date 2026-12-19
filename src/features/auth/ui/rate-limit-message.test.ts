import { describe, expect, it } from "vitest";
import { rateLimitMessage } from "./rate-limit-message";

describe("rateLimitMessage", () => {
  it("names seconds for waits under a minute", () => {
    expect(rateLimitMessage(1)).toBe("Zu viele Versuche. Bitte warte 1 Sekunde.");
    expect(rateLimitMessage(42)).toBe("Zu viele Versuche. Bitte warte 42 Sekunden.");
  });

  it("rounds longer waits up to whole minutes", () => {
    expect(rateLimitMessage(60)).toBe("Zu viele Versuche. Bitte warte 1 Minute.");
    expect(rateLimitMessage(61)).toBe("Zu viele Versuche. Bitte warte 2 Minuten.");
    expect(rateLimitMessage(15 * 60)).toBe("Zu viele Versuche. Bitte warte 15 Minuten.");
  });
});
