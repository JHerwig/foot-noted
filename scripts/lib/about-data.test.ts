import { describe, expect, it } from "vitest";
import { buildAboutData } from "./about-data.mjs";

const LICENSES: Record<string, string | undefined> = { react: "MIT", zod: "MIT" };
const readLicense = (name: string) => LICENSES[name];

describe("buildAboutData", () => {
  it("lists the direct dependencies sorted by name with their installed version and license", () => {
    const data = buildAboutData({
      dependencies: { zod: "^4.6.7", react: "19.3.1" },
      readInstalled: (name: string) => ({
        version: name === "zod" ? "4.6.8" : "19.3.1",
        license: readLicense(name),
      }),
      commit: "abcdef1234567890",
      builtAt: new Date("2026-12-21T10:30:00Z"),
    });

    expect(data.libraries).toEqual([
      { name: "react", version: "19.3.1", license: "MIT" },
      { name: "zod", version: "4.6.8", license: "MIT" },
    ]);
  });

  it("shortens the commit and keeps the build date without time", () => {
    const data = buildAboutData({
      dependencies: {},
      readInstalled: () => ({ version: "1.0.0", license: "MIT" }),
      commit: "abcdef1234567890",
      builtAt: new Date("2026-12-21T23:59:59Z"),
    });

    expect(data.commit).toBe("abcdef1");
    expect(data.builtOn).toBe("2026-12-21");
  });

  it("falls back to the declared range and an unknown license when a package is not installed", () => {
    const data = buildAboutData({
      dependencies: { react: "^19.0.0" },
      readInstalled: () => null,
      commit: null,
      builtAt: new Date("2026-01-02T00:00:00Z"),
    });

    expect(data.commit).toBeNull();
    expect(data.libraries).toEqual([{ name: "react", version: "^19.0.0", license: null }]);
  });
});
