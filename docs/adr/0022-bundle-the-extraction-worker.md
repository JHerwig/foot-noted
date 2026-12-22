# ADR 0022: Extraktions-Worker mit pdfjs-dist zu einer Datei bündeln

- **Status:** Accepted
- **Datum:** 2026-12-22
- **Ergänzt:** [ADR 0009](0009-pdf-processing-stack.md)

## Kontext

[ADR 0009](0009-pdf-processing-stack.md) legt fest, dass pdf.js in einem eigenen Child Process läuft. Der Worker (`extract-worker.ts`) wird per `spawn` gestartet und importiert `pdfjs-dist` erst zur Laufzeit. Der File Tracer von Next.js sieht weder den Worker noch seine Imports, deshalb stand beides in `outputFileTracingIncludes`. Auf Vercel scheiterte die Verarbeitung jedes PDFs mit `unknown` (#344): Mit pnpm ist `node_modules/pdfjs-dist` ein Symlink in `node_modules/.pnpm`, und das Paket war im Deployment nicht auffindbar.

Drei Varianten wurden parallel auf Vercel-Previews erprobt (Branches `fix/344-trace-pnpm-path`, `fix/344-hoisted-linker`, `fix/344-bundle-worker`). Bestätigt ist, dass das Bündeln des Workers samt pdfjs-dist funktioniert: Der Upload eines PDFs erreicht den Status „Bereit“.

## Alternativen

- **Include auf den echten pnpm-Pfad.** Kleinste Änderung, unter pnpm laut Community-Berichten aber unzuverlässig. Als Entscheidung verworfen, weil das Bündeln nachweislich funktioniert.
- **`nodeLinker: hoisted`.** Ändert den Aufbau von `node_modules` für das ganze Projekt.
- **Andere PDF-Library für Serverless** (z. B. `unpdf`). Würde die Engine von Extraktion und Viewer trennen, die ADR 0009 bewusst gleich hält.
- **Bündeln mit Rolldown/Vite.** Beides ist nur transitiv installiert, esbuild ist dafür gedacht und ohne Konfigurationsaufwand nutzbar.

## Entscheidung

- `scripts/build-extract-worker.mjs` bündelt den Worker mit esbuild nach `.generated/extract-worker.mjs`. Der Schritt läuft in `prebuild` und `predev`.
- pdf.js lädt sein Worker-Modul (`pdf.worker.mjs`) relativ zur importierenden Datei. `scripts/extract-worker-shim.mjs` registriert es vorab als `globalThis.pdfjsWorker`, damit das Bundle ohne weitere Dateien läuft.
- `outputFileTracingIncludes` nennt nur noch `.generated/extract-worker.mjs`. Der Pfad in `src/app/_lib/sources.ts` zeigt auf das Bundle.
- Der Extractor meldet das Ende des Workers ohne Ergebnis mit dem Ende von stderr an einen optionalen Callback (`onWorkerCrash`). `sources.ts` schreibt es ins Server-Log. Der Grund erscheint damit im Log, `failure_reason` bleibt `unknown`.
- Neue Dev-Dependency: `esbuild` (MIT). Sein Build-Skript ist in `pnpm-workspace.yaml` unter `allowBuilds` ausgeschaltet, es nutzt vorgebaute Plattformpakete.

## Konsequenzen

- Der Worker hängt nicht mehr an `node_modules` zur Laufzeit. Ein Unit-Test führt das Bundle in einem leeren Ordner aus.
- Die Integrationstests des Extractors laufen weiter gegen `extract-worker.ts`. Das Bundle wird dort nicht geprüft, sondern durch den Test des Build-Schritts und den Upload auf einer Preview.
- Ein Update von `pdfjs-dist` wirkt erst nach einem neuen Build. Das Bundle liegt in `.generated/` und wird nicht eingecheckt.
- Der Build braucht `esbuild`. Fehlt es, bricht der Build ab, statt erst zur Laufzeit zu scheitern.
- Das Bundle ist etwa 1 MB groß und liegt im Function-Bundle der Route `/notebooks/[notebookId]`.
