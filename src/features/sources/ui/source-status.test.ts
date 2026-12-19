import { describe, expect, it } from "vitest";
import { statusLabel } from "./source-status";

describe("statusLabel", () => {
  it("names every status in German", () => {
    expect(statusLabel("uploading")).toBe("Wird hochgeladen");
    expect(statusLabel("processing")).toBe("In Verarbeitung");
    expect(statusLabel("ready")).toBe("Bereit");
    expect(statusLabel("failed")).toBe("Fehlgeschlagen");
  });
});
