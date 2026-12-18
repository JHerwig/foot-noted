import { describe, expect, it } from "vitest";
import { providerErrorMessage, refusalMessage } from "./search-messages";

describe("messages about access", () => {
  it("tells a user without access what to do", () => {
    expect(refusalMessage("no-access")).toMatch(/Claude-API-Key/);
    expect(refusalMessage("no-access")).toMatch(/Admin/);
  });

  it("tells a user whose key was refused where to fix it", () => {
    expect(providerErrorMessage("invalid-key")).toMatch(/Profil/);
  });
});
