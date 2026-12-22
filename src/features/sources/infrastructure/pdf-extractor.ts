import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { ExtractionResult, PdfExtractor } from "../application/process-source";

const MEMORY_POLL_MS = 100;
const STDERR_TAIL_BYTES = 4096;
const BYTES_PER_MB = 1024 * 1024;
const BYTES_PER_KB = 1024;
const HEAP_OVERHEAD_FACTOR = 0.75;

export type PdfExtractorOptions = {
  workerPath: string;
  maxPages: number;
  timeoutMs: number;
  // Resident memory of the child. Only enforced on Linux, where /proc exists (ADR 0009).
  maxRssBytes: number;
  // Called with the end of stderr when the worker ends without a result, so that a missing file or
  // module shows up in the server log instead of only as an unknown failure.
  onWorkerCrash?: (diagnostic: string) => void;
};

const workerOutputSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("extracted"),
    pageCount: z.number().int().positive(),
    pages: z.array(z.object({ pageNumber: z.number().int().positive(), text: z.string() })),
    originalDate: z.object({ iso: z.string(), origin: z.enum(["xmp", "info"]) }).nullable(),
  }),
  z.object({
    status: z.literal("failed"),
    reason: z.enum(["corrupt", "encrypted", "too-many-pages", "unknown"]),
  }),
]);

function parseOutput(stdout: string): ExtractionResult {
  try {
    const output = workerOutputSchema.parse(JSON.parse(stdout));
    if (output.status === "failed") return output;
    return {
      status: "extracted",
      pageCount: output.pageCount,
      pages: output.pages,
      originalDate: output.originalDate
        ? { date: new Date(output.originalDate.iso), origin: output.originalDate.origin }
        : null,
    };
  } catch {
    return { status: "failed", reason: "unknown" };
  }
}

async function residentBytes(pid: number): Promise<number | null> {
  try {
    const status = await readFile(`/proc/${pid}/status`, "utf8");
    const kilobytes = /^VmRSS:\s+(\d+)\s+kB/m.exec(status)?.[1];
    return kilobytes ? Number(kilobytes) * BYTES_PER_KB : null;
  } catch {
    return null;
  }
}

// The PDF is parsed in its own process, so that a decompression bomb costs that process and not
// the one that serves other requests. The parent ends it when a limit is exceeded.
export function createPdfExtractor(options: PdfExtractorOptions): PdfExtractor {
  return {
    extract(pdf) {
      return new Promise<ExtractionResult>((resolve) => {
        const heapMb = Math.floor((options.maxRssBytes / BYTES_PER_MB) * HEAP_OVERHEAD_FACTOR);
        const child = spawn(
          process.execPath,
          [`--max-old-space-size=${heapMb}`, options.workerPath, String(options.maxPages)],
          { stdio: ["pipe", "pipe", "pipe"] },
        );

        let stdout = "";
        let stderrTail = "";
        let limitHit: "timeout" | "memory" | null = null;
        let finished = false;

        const stop = (reason: "timeout" | "memory") => {
          limitHit ??= reason;
          child.kill("SIGKILL");
        };
        const timer = setTimeout(() => stop("timeout"), options.timeoutMs);
        const poller =
          process.platform === "linux" && child.pid !== undefined
            ? setInterval(() => {
                void residentBytes(child.pid as number).then((rss) => {
                  if (rss !== null && rss > options.maxRssBytes) stop("memory");
                });
              }, MEMORY_POLL_MS)
            : null;

        const finish = (result: ExtractionResult) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          if (poller) clearInterval(poller);
          resolve(result);
        };

        child.stdout.on("data", (chunk: Buffer) => {
          stdout += chunk.toString("utf8");
        });
        // Only the end of stderr is kept, to tell an exhausted heap from other crashes.
        child.stderr.on("data", (chunk: Buffer) => {
          stderrTail = (stderrTail + chunk.toString("utf8")).slice(-STDERR_TAIL_BYTES);
        });
        child.on("error", (error) => {
          options.onWorkerCrash?.(error.message);
          finish({ status: "failed", reason: "unknown" });
        });
        child.stdin.on("error", () => undefined);
        child.on("close", () => {
          if (limitHit) return finish({ status: "failed", reason: limitHit });
          if (stdout.trim() === "") {
            const outOfMemory = /heap out of memory|allocation failed/i.test(stderrTail);
            if (!outOfMemory) options.onWorkerCrash?.(stderrTail);
            return finish({ status: "failed", reason: outOfMemory ? "memory" : "unknown" });
          }
          return finish(parseOutput(stdout));
        });

        child.stdin.end(Buffer.from(pdf));
      });
    },
  };
}
