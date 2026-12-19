// Fails if existing test cases were changed or deleted since the given base. Added test cases and
// changed import statements are allowed. Runs with plain `node` (type stripping), so it uses
// erasable TypeScript syntax only and has no imports besides Node built-ins.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export type FileChange = {
  status: "A" | "M" | "D" | "R";
  path: string;
  oldPath?: string;
  before?: string;
  after?: string;
};

const TEST_FILE_PATTERN = /(^|\/)(tests?|__tests__|e2e)\/|\.(test|spec)\.[^/]+$/;

const MODULE_BINDINGS = String.raw`(?:\*(?:\s+as\s+[\w$]+)?|[\w$]+|\{[^}]*\}|[\w$]+\s*,\s*(?:\{[^}]*\}|\*\s+as\s+[\w$]+))`;
const SOURCE = String.raw`["'][^"']+["']`;
// `import x from "y"`, `import type { x } from "y"`, `export { x } from "y"`, `export * from "y"`
const BINDING_STATEMENT = String.raw`(?:import|export)\s+(?:type\s+)?${MODULE_BINDINGS}\s*from\s*${SOURCE}`;
const SIDE_EFFECT_IMPORT = String.raw`import\s*${SOURCE}`;
const MODULE_STATEMENT = new RegExp(
  String.raw`^(?:${BINDING_STATEMENT}|${SIDE_EFFECT_IMPORT})\s*;?[ \t]*\r?\n?`,
  "gm",
);

export function isTestFile(path: string): boolean {
  return TEST_FILE_PATTERN.test(path);
}

export function stripImports(source: string): string {
  return source.replace(MODULE_STATEMENT, "");
}

function significantLines(source: string): string[] {
  return stripImports(source.replaceAll("\r\n", "\n"))
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== "");
}

// True if `after` only adds lines to `before` (ignoring imports and blank lines). Any changed or
// removed line fails. Known limit: a line added inside an existing test case is not detected.
export function isAdditiveChange(before: string, after: string): boolean {
  const remaining = significantLines(after);
  let position = 0;
  for (const line of significantLines(before)) {
    const found = remaining.indexOf(line, position);
    if (found === -1) return false;
    position = found + 1;
  }
  return true;
}

// Reads `git diff --name-status -M -z` output: status, then one path (two for renames).
export function parseNameStatus(output: string): Omit<FileChange, "before" | "after">[] {
  const tokens = output.split("\0").filter((token) => token !== "");
  const changes: Omit<FileChange, "before" | "after">[] = [];
  for (let index = 0; index < tokens.length;) {
    const code = tokens[index++]!.charAt(0);
    if (code === "R" || code === "C") {
      const oldPath = tokens[index++]!;
      const path = tokens[index++]!;
      changes.push(code === "R" ? { status: "R", oldPath, path } : { status: "A", path });
    } else {
      const path = tokens[index++]!;
      changes.push({ status: code === "A" || code === "D" ? code : "M", path });
    }
  }
  return changes;
}

export function findDisallowedTestChanges(changes: FileChange[]): string[] {
  const flagged = new Set<string>();
  for (const change of changes) {
    const original = change.oldPath ?? change.path;
    if (change.status === "A" || !isTestFile(original)) continue;

    const removed = change.status === "D" || !isTestFile(change.path);
    const onlyAdditions =
      change.before !== undefined &&
      change.after !== undefined &&
      isAdditiveChange(change.before, change.after);
    if (removed || !onlyAdditions) flagged.add(original);
  }
  return [...flagged];
}

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function readChanges(base: string): FileChange[] {
  const mergeBase = git(["merge-base", base, "HEAD"]).trim();
  const output = git(["diff", "--name-status", "-M", "-z", `${mergeBase}...HEAD`]);
  return parseNameStatus(output).map((change) => {
    const involvesTest = isTestFile(change.path) || isTestFile(change.oldPath ?? "");
    if (!involvesTest || change.status === "A") return change;
    const before = git(["show", `${mergeBase}:${change.oldPath ?? change.path}`]);
    const after = change.status === "D" ? undefined : git(["show", `HEAD:${change.path}`]);
    return { ...change, before, after };
  });
}

function main(base: string | undefined): number {
  if (!base) {
    console.error("usage: check-test-changes.mts <base-ref>");
    return 2;
  }
  const flagged = findDisallowedTestChanges(readChanges(base));
  if (flagged.length === 0) {
    console.log("No existing test cases changed or deleted.");
    return 0;
  }
  console.log(
    "Existing test cases were changed or deleted. This needs an approved issue and the label 'test-change-approved':",
  );
  console.log(flagged.join("\n"));
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv[2]);
}
