import { describe, expect, it } from "vitest";
import { parsePreferences } from "./preferences";

const order = ["groq", "own", "operator", "cloudflare"];

describe("parsePreferences with a chosen access", () => {
  it("keeps the access the user picked by hand", () => {
    expect(parsePreferences({ order, inactive: [], preferred: "groq" })).toEqual({
      order,
      inactive: [],
      preferred: "groq",
    });
  });

  it("treats no pick and null as Auto", () => {
    expect(parsePreferences({ order, inactive: [] })?.preferred).toBeUndefined();
    expect(parsePreferences({ order, inactive: [], preferred: null })?.preferred).toBeUndefined();
  });

  it("refuses an access that does not exist", () => {
    expect(parsePreferences({ order, inactive: [], preferred: "openai" })).toBeNull();
    expect(parsePreferences({ order, inactive: [], preferred: 1 })).toBeNull();
  });
});
