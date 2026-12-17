import { describe, expect, it } from "vitest";
import { isActivePath, ROUTES } from "./routes";

describe("ROUTES.notebook", () => {
  it("builds the detail route of a notebook", () => {
    expect(ROUTES.notebook("abc")).toBe("/notebooks/abc");
  });

  it("encodes ids so they cannot change the path", () => {
    expect(ROUTES.notebook("a/b?c")).toBe("/notebooks/a%2Fb%3Fc");
  });
});

describe("isActivePath", () => {
  it.each([
    ["/notebooks", "/notebooks", true],
    ["/notebooks/abc", "/notebooks", true],
    ["/notebooks/abc/", "/notebooks", true],
    ["/notebooks-archive", "/notebooks", false],
    ["/profile", "/notebooks", false],
    ["/", "/notebooks", false],
  ])("for %s and %s gives %s", (pathname, href, expected) => {
    expect(isActivePath(pathname, href)).toBe(expected);
  });
});
