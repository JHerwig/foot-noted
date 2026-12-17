import { describe, expect, it } from "vitest";
import { NOTEBOOK_NAME_MAX_LENGTH, parseNotebookName } from "./notebook-name";

describe("parseNotebookName", () => {
  it("trims the name", () => {
    expect(parseNotebookName("  Quartalsbericht  ")).toEqual({ ok: true, name: "Quartalsbericht" });
  });

  it("accepts the longest allowed name", () => {
    const name = "a".repeat(NOTEBOOK_NAME_MAX_LENGTH);

    expect(parseNotebookName(name)).toEqual({ ok: true, name });
  });

  it("rejects an empty name and one of only spaces", () => {
    expect(parseNotebookName("")).toEqual({ ok: false, reason: "empty" });
    expect(parseNotebookName("   \t ")).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects a name that is too long, counted after trimming", () => {
    expect(parseNotebookName("a".repeat(NOTEBOOK_NAME_MAX_LENGTH + 1))).toEqual({
      ok: false,
      reason: "too-long",
    });
    expect(parseNotebookName(` ${"a".repeat(NOTEBOOK_NAME_MAX_LENGTH)} `).ok).toBe(true);
  });
});
