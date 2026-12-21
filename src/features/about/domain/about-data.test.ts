import { describe, expect, it } from "vitest";
import { parseAboutData } from "./about-data";

const valid = {
  commit: "abcdef1",
  builtOn: "2026-12-21",
  libraries: [{ name: "react", version: "19.3.1", license: "MIT" }],
};

describe("parseAboutData", () => {
  it("returns the data of a valid file", () => {
    expect(parseAboutData(JSON.stringify(valid))).toEqual(valid);
  });

  it("accepts a missing commit and license", () => {
    const data = {
      ...valid,
      commit: null,
      libraries: [{ name: "x", version: "1", license: null }],
    };
    expect(parseAboutData(JSON.stringify(data))).toEqual(data);
  });

  it("returns null for broken JSON", () => {
    expect(parseAboutData("{")).toBeNull();
  });

  it("returns null when the shape does not match", () => {
    expect(parseAboutData(JSON.stringify({ ...valid, builtOn: "yesterday" }))).toBeNull();
  });
});
