import { describe, expect, it } from "vitest";
import { ACCESSES, DEFAULT_ACCESS_ORDER, parsePreferences } from "./preferences";

describe("parsePreferences", () => {
  const order = ["groq", "own", "operator", "cloudflare"];

  it("accepts an order of all accesses with some of them switched off", () => {
    expect(parsePreferences({ order, inactive: ["operator"] })).toEqual({
      order,
      inactive: ["operator"],
    });
  });

  it("accepts nothing switched off", () => {
    expect(parsePreferences({ order, inactive: [] })?.inactive).toEqual([]);
  });

  it("refuses an order that misses an access or has one twice", () => {
    expect(parsePreferences({ order: ["own", "operator", "groq"], inactive: [] })).toBeNull();
    expect(
      parsePreferences({ order: ["own", "own", "operator", "groq"], inactive: [] }),
    ).toBeNull();
    expect(parsePreferences({ order: [...order, "own"], inactive: [] })).toBeNull();
  });

  it("refuses an access that does not exist", () => {
    expect(
      parsePreferences({ order: ["own", "operator", "cloudflare", "openai"], inactive: [] }),
    ).toBeNull();
    expect(parsePreferences({ order, inactive: ["openai"] })).toBeNull();
  });

  it("refuses the same access switched off twice", () => {
    expect(parsePreferences({ order, inactive: ["groq", "groq"] })).toBeNull();
  });

  it("refuses anything that is not an object with two lists", () => {
    for (const input of [null, "x", 1, [], {}, { order }, { order, inactive: "groq" }]) {
      expect(parsePreferences(input)).toBeNull();
    }
  });
});

describe("DEFAULT_ACCESS_ORDER", () => {
  it("lists every access once, the own key first", () => {
    expect([...DEFAULT_ACCESS_ORDER].sort()).toEqual([...ACCESSES].sort());
    expect(DEFAULT_ACCESS_ORDER[0]).toBe("own");
  });
});
