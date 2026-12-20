import { describe, expect, it } from "vitest";
import { showsStatusBadge } from "./source-status";

describe("showsStatusBadge", () => {
  it("highlights only a source that is processing or failed", () => {
    expect(showsStatusBadge("processing")).toBe(true);
    expect(showsStatusBadge("failed")).toBe(true);
  });

  it("shows no badge for a ready source or a running upload", () => {
    expect(showsStatusBadge("ready")).toBe(false);
    expect(showsStatusBadge("uploading")).toBe(false);
  });
});
