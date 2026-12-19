import { describe, expect, it } from "vitest";
import { parseUploadLimitsEnv } from "./env";

describe("parseUploadLimitsEnv", () => {
  it("defaults to 20 MB, 300 pages and 20 sources", () => {
    expect(parseUploadLimitsEnv({})).toEqual({
      MAX_FILE_MB: 20,
      MAX_PAGES: 300,
      MAX_SOURCES_PER_NOTEBOOK: 20,
    });
  });

  it("treats empty values as unset", () => {
    expect(
      parseUploadLimitsEnv({ MAX_FILE_MB: "", MAX_PAGES: "", MAX_SOURCES_PER_NOTEBOOK: "" }),
    ).toEqual({ MAX_FILE_MB: 20, MAX_PAGES: 300, MAX_SOURCES_PER_NOTEBOOK: 20 });
  });

  it("reads configured limits", () => {
    expect(
      parseUploadLimitsEnv({ MAX_FILE_MB: "5", MAX_PAGES: "50", MAX_SOURCES_PER_NOTEBOOK: "3" }),
    ).toEqual({ MAX_FILE_MB: 5, MAX_PAGES: 50, MAX_SOURCES_PER_NOTEBOOK: 3 });
  });

  it.each([
    ["MAX_FILE_MB", "0"],
    ["MAX_PAGES", "-1"],
    ["MAX_SOURCES_PER_NOTEBOOK", "abc"],
    ["MAX_FILE_MB", "2.5"],
  ])("rejects %s=%j and names the variable", (name, value) => {
    expect(() => parseUploadLimitsEnv({ [name]: value })).toThrow(name);
  });
});
