import { describe, expect, it } from "vitest";
import { parseUploadLimitsEnv } from "./env";

describe("parseUploadLimitsEnv", () => {
  it("defaults to 20 MB, 300 pages and 100 MB of storage per user", () => {
    expect(parseUploadLimitsEnv({})).toEqual({
      MAX_FILE_MB: 20,
      MAX_PAGES: 300,
      MAX_USER_STORAGE_MB: 100,
    });
  });

  it("treats empty values as unset", () => {
    expect(
      parseUploadLimitsEnv({ MAX_FILE_MB: "", MAX_PAGES: "", MAX_USER_STORAGE_MB: "" }),
    ).toEqual({ MAX_FILE_MB: 20, MAX_PAGES: 300, MAX_USER_STORAGE_MB: 100 });
  });

  it("reads configured limits", () => {
    expect(
      parseUploadLimitsEnv({ MAX_FILE_MB: "5", MAX_PAGES: "50", MAX_USER_STORAGE_MB: "30" }),
    ).toEqual({ MAX_FILE_MB: 5, MAX_PAGES: 50, MAX_USER_STORAGE_MB: 30 });
  });

  it.each([
    ["MAX_FILE_MB", "0"],
    ["MAX_PAGES", "-1"],
    ["MAX_USER_STORAGE_MB", "abc"],
    ["MAX_FILE_MB", "2.5"],
  ])("rejects %s=%j and names the variable", (name, value) => {
    expect(() => parseUploadLimitsEnv({ [name]: value })).toThrow(name);
  });
});
