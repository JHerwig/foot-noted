import { describe, expect, it } from "vitest";
import { retryMessage } from "./retry-message";

describe("retryMessage", () => {
  it("stays silent when the retry started or the source is no longer failed", () => {
    expect(retryMessage({ status: "restarted" })).toBeNull();
    expect(retryMessage({ status: "not-failed" })).toBeNull();
  });

  it("tells the user what to do when the retry did not work", () => {
    expect(retryMessage({ status: "not-found" })).toMatch(/Lade die Seite neu/);
    expect(retryMessage({ status: "unavailable" })).toMatch(/in einem Moment erneut/);
  });
});
