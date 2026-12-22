import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";

const BUILD_TIMEOUT_MS = 60_000;
const MAX_PAGES = "5";

describe("bundled extraction worker", () => {
  it(
    "extracts a PDF from a folder without node_modules",
    () => {
      execFileSync(process.execPath, ["scripts/build-extract-worker.mjs"], { stdio: "pipe" });
      // On Vercel nothing but the bundle is guaranteed to exist next to the worker, so the copy
      // must not resolve pdfjs-dist or its worker module from the repository.
      const isolated = mkdtempSync(join(tmpdir(), "extract-worker-bundle-"));
      const bundle = join(isolated, "extract-worker.mjs");
      copyFileSync(".generated/extract-worker.mjs", bundle);

      const run = spawnSync(process.execPath, [bundle, MAX_PAGES], {
        input: makePdf(["Hallo Welt", "Seite zwei"]),
        encoding: "utf8",
      });

      expect(JSON.parse(run.stdout)).toMatchObject({
        status: "extracted",
        pages: [
          { pageNumber: 1, text: "Hallo Welt" },
          { pageNumber: 2, text: "Seite zwei" },
        ],
      });
    },
    BUILD_TIMEOUT_MS,
  );
});
