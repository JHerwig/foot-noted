// pdf.js looks for its worker module next to the importing file. Registering it here keeps the
// bundle self-contained, so nothing but the single bundled file has to exist at runtime.
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";

globalThis.pdfjsWorker = pdfjsWorker;
