// Bundles the extraction worker with pdfjs-dist into one file. The worker runs in its own process,
// so the file tracer of Next.js never sees its imports and a plain copy would lack pdfjs-dist.
import { build } from "esbuild";

await build({
  entryPoints: ["src/features/sources/infrastructure/extract-worker.ts"],
  inject: ["scripts/extract-worker-shim.mjs"],
  outfile: ".generated/extract-worker.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  logLevel: "warning",
});
