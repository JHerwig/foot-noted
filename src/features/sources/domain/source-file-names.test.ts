import { describe, expect, it } from "vitest";
import { SOURCE_NAME_MAX_LENGTH, displayNameFor } from "./source-file";

describe("displayNameFor with a name that is too long", () => {
  it("cuts a name without extension to the limit", () => {
    expect(displayNameFor("a".repeat(SOURCE_NAME_MAX_LENGTH + 30))).toBe(
      "a".repeat(SOURCE_NAME_MAX_LENGTH),
    );
  });

  it("keeps the extension of a long name", () => {
    const name = displayNameFor(`${"a".repeat(SOURCE_NAME_MAX_LENGTH + 30)}.pdf`);

    expect(name).toHaveLength(SOURCE_NAME_MAX_LENGTH);
    expect(name.endsWith(".pdf")).toBe(true);
  });
});
