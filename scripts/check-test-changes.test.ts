import { describe, expect, it } from "vitest";
import {
  findDisallowedTestChanges,
  isAdditiveChange,
  isTestFile,
  parseNameStatus,
  stripImports,
  type FileChange,
} from "./check-test-changes.mjs";

const TEST_PATH = "src/features/auth/application/session.test.ts";

const before = `import { describe, expect, it } from "vitest";
import { login } from "./session";

describe("login", () => {
  it("works", () => {
    expect(login()).toBe(true);
  });
});
`;

describe("isTestFile", () => {
  it.each([
    "src/a/b.test.ts",
    "src/a/b.spec.tsx",
    "tests/helper.ts",
    "src/__tests__/x.ts",
    "e2e/login.ts",
    "apps/e2e/login.ts",
  ])("treats %s as a test file", (path) => {
    expect(isTestFile(path)).toBe(true);
  });

  it.each(["src/a/b.ts", "src/latest/x.ts", "scripts/check-test-changes.ts"])(
    "does not treat %s as a test file",
    (path) => {
      expect(isTestFile(path)).toBe(false);
    },
  );
});

describe("stripImports", () => {
  it("removes single-line, multi-line, type, side-effect and re-export statements", () => {
    const source = `import a from "a";
import type { B } from "b";
import {
  c,
  d,
} from "c";
import "side-effect";
export { e } from "e";
export * from "f";
const kept = 1;
`;

    expect(stripImports(source).trim()).toBe("const kept = 1;");
  });

  it("keeps exports without a source and dynamic imports", () => {
    const source = `export const a = 1;\nconst m = await import("x");\n`;

    expect(stripImports(source)).toBe(source);
  });
});

describe("isAdditiveChange", () => {
  it("accepts a changed import path", () => {
    const after = before.replace('"./session"', '"./login-logout"');

    expect(isAdditiveChange(before, after)).toBe(true);
  });

  it("accepts a split import", () => {
    const after = before.replace(
      'import { login } from "./session";',
      'import { login } from "./login-logout";\nimport { other } from "./session";',
    );

    expect(isAdditiveChange(before, after)).toBe(true);
  });

  it("rejects a changed assertion", () => {
    expect(isAdditiveChange(before, before.replace("toBe(true)", "toBe(false)"))).toBe(false);
  });

  it("rejects a changed test name", () => {
    expect(isAdditiveChange(before, before.replace('"works"', '"still works"'))).toBe(false);
  });

  it("rejects an import change combined with a behavior change", () => {
    const after = before
      .replace('"./session"', '"./login-logout"')
      .replace("toBe(true)", "toBe(1)");

    expect(isAdditiveChange(before, after)).toBe(false);
  });

  it("accepts an added test case", () => {
    expect(isAdditiveChange(before, `${before}\nit("new", () => {});\n`)).toBe(true);
  });

  it("accepts an added test case together with a changed import", () => {
    const after = `${before.replace('"./session"', '"./login-logout"')}\nit("new", () => {});\n`;

    expect(isAdditiveChange(before, after)).toBe(true);
  });

  it("rejects a deleted test case", () => {
    expect(isAdditiveChange(`${before}\nit("old", () => {});\n`, before)).toBe(false);
  });

  it("rejects a changed test case next to an added one", () => {
    const after = `${before.replace("toBe(true)", "toBe(false)")}\nit("new", () => {});\n`;

    expect(isAdditiveChange(before, after)).toBe(false);
  });
});

describe("parseNameStatus", () => {
  it("reads added, modified, deleted and renamed entries", () => {
    const output = [
      "A",
      "new.ts",
      "M",
      "changed.ts",
      "D",
      "gone.ts",
      "R087",
      "old.ts",
      "moved.ts",
      "",
    ].join("\0");

    expect(parseNameStatus(output)).toEqual([
      { status: "A", path: "new.ts" },
      { status: "M", path: "changed.ts" },
      { status: "D", path: "gone.ts" },
      { status: "R", oldPath: "old.ts", path: "moved.ts" },
    ]);
  });

  it("returns nothing for an empty diff", () => {
    expect(parseNameStatus("")).toEqual([]);
  });
});

describe("findDisallowedTestChanges", () => {
  const modified = (after: string): FileChange => ({ status: "M", path: TEST_PATH, before, after });

  it("allows a new test file", () => {
    expect(findDisallowedTestChanges([{ status: "A", path: TEST_PATH, after: before }])).toEqual(
      [],
    );
  });

  it("allows a modification that only touches imports", () => {
    expect(
      findDisallowedTestChanges([modified(before.replace('"./session"', '"./login-logout"'))]),
    ).toEqual([]);
  });

  it("allows an added test case in an existing test file", () => {
    expect(findDisallowedTestChanges([modified(`${before}\nit("new", () => {});\n`)])).toEqual([]);
  });

  it("flags a modification of a test function", () => {
    expect(
      findDisallowedTestChanges([modified(before.replace("toBe(true)", "toBe(false)"))]),
    ).toEqual([TEST_PATH]);
  });

  it("flags a deleted test file", () => {
    expect(findDisallowedTestChanges([{ status: "D", path: TEST_PATH, before }])).toEqual([
      TEST_PATH,
    ]);
  });

  it("allows a moved test file when only imports differ", () => {
    const moved: FileChange = {
      status: "R",
      oldPath: TEST_PATH,
      path: "src/features/auth/session.test.ts",
      before,
      after: before.replace('"./session"', '"./application/session"'),
    };

    expect(findDisallowedTestChanges([moved])).toEqual([]);
  });

  it("flags a moved test file when more than imports changed", () => {
    const moved: FileChange = {
      status: "R",
      oldPath: TEST_PATH,
      path: "src/features/auth/session.test.ts",
      before,
      after: before.replace("toBe(true)", "toBe(false)"),
    };

    expect(findDisallowedTestChanges([moved])).toEqual([TEST_PATH]);
  });

  it("flags a test file renamed to a non-test path", () => {
    const renamed: FileChange = {
      status: "R",
      oldPath: TEST_PATH,
      path: "src/features/auth/session-checks.ts",
      before,
      after: before,
    };

    expect(findDisallowedTestChanges([renamed])).toEqual([TEST_PATH]);
  });

  it("ignores changes to files that are not tests", () => {
    expect(
      findDisallowedTestChanges([
        { status: "M", path: "src/a.ts", before: "a", after: "b" },
        { status: "D", path: "src/b.ts", before: "a" },
      ]),
    ).toEqual([]);
  });
});
