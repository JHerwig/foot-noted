// Writes .generated/about.json before dev and build. The page reads it at runtime, so a missing file
// shows the error state instead of breaking typecheck and tests.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildAboutData } from "./lib/about-data.mjs";

const OUTPUT_DIR = ".generated";
const OUTPUT_FILE = `${OUTPUT_DIR}/about.json`;

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function readInstalled(name) {
  try {
    const { version, license } = readJson(`node_modules/${name}/package.json`);
    return { version, license: typeof license === "string" ? license : null };
  } catch {
    return null;
  }
}

// Vercel builds from a checkout that may carry the commit only as an environment variable.
function readCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

const data = buildAboutData({
  dependencies: readJson("package.json").dependencies,
  readInstalled,
  commit: readCommit(),
  builtAt: new Date(),
});

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(OUTPUT_FILE, `${JSON.stringify(data, null, 2)}\n`);
