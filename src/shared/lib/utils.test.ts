import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("joins class names and drops falsy values", () => {
    expect(cn("flex", false, undefined, "gap-2")).toBe("flex gap-2");
  });

  it("lets the later of two conflicting Tailwind classes win", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});
