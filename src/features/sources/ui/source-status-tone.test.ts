import { describe, expect, it } from "vitest";
import { statusTone } from "./source-status";

describe("statusTone", () => {
  it("shows ready as success, processing as warning and failed as danger", () => {
    expect(statusTone("ready")).toBe("success");
    expect(statusTone("processing")).toBe("warning");
    expect(statusTone("failed")).toBe("danger");
  });

  it("keeps an upload in progress neutral", () => {
    expect(statusTone("uploading")).toBe("neutral");
  });
});
