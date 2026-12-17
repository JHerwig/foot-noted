import { describe, expect, it } from "vitest";
import { applyThemeInitScript, parseStoredTheme, resolveTheme, THEME_STORAGE_KEY } from "./theme";

describe("parseStoredTheme", () => {
  it.each(["light", "dark"] as const)("accepts %s", (value) => {
    expect(parseStoredTheme(value)).toBe(value);
  });

  it.each([null, "", "system", "Dark", "blue"])("treats %j as no manual choice", (value) => {
    expect(parseStoredTheme(value)).toBeUndefined();
  });
});

describe("resolveTheme", () => {
  it.each([
    { stored: "light", systemPrefersDark: true, expected: "light" },
    { stored: "dark", systemPrefersDark: false, expected: "dark" },
    { stored: undefined, systemPrefersDark: true, expected: "dark" },
    { stored: undefined, systemPrefersDark: false, expected: "light" },
  ] as const)(
    "gives $expected for stored=$stored and systemPrefersDark=$systemPrefersDark",
    ({ stored, systemPrefersDark, expected }) => {
      expect(resolveTheme(stored, systemPrefersDark)).toBe(expected);
    },
  );
});

describe("theme init script", () => {
  function run({ stored, systemPrefersDark }: { stored?: string; systemPrefersDark: boolean }) {
    const classes = new Set<string>();
    const root = {
      classList: {
        toggle: (name: string, force: boolean) =>
          force ? classes.add(name) : classes.delete(name),
      },
    };
    const storage = {
      getItem: (key: string) => (key === THEME_STORAGE_KEY ? (stored ?? null) : null),
    };
    const matchMedia = () => ({ matches: systemPrefersDark });
    new Function("document", "localStorage", "matchMedia", applyThemeInitScript)(
      { documentElement: root },
      storage,
      matchMedia,
    );
    return classes.has("dark");
  }

  it.each([
    { stored: "light", systemPrefersDark: true },
    { stored: "dark", systemPrefersDark: false },
    { stored: undefined, systemPrefersDark: true },
    { stored: undefined, systemPrefersDark: false },
    { stored: "garbage", systemPrefersDark: true },
  ])("agrees with resolveTheme for %j", ({ stored, systemPrefersDark }) => {
    const expected = resolveTheme(parseStoredTheme(stored ?? null), systemPrefersDark) === "dark";

    expect(run({ stored, systemPrefersDark })).toBe(expected);
  });

  it("does not throw when storage is unavailable", () => {
    const failing = () => {
      throw new Error("denied");
    };

    expect(() =>
      new Function("document", "localStorage", "matchMedia", applyThemeInitScript)(
        {},
        { getItem: failing },
        failing,
      ),
    ).not.toThrow();
  });
});
