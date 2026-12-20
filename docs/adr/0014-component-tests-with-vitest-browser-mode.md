# ADR 0014: Komponententests mit Vitest Browser Mode

- **Status:** Accepted
- **Datum:** 2026-12-20

## Kontext

React-Komponenten (`.tsx`) sind bewusst von Unit-Tests und Coverage ausgenommen (Kommentar in `vitest.config.mts`): Darstellung und Interaktion werden nur per E2E mit Playwright geprüft. Ein ADR dazu gibt es nicht, die Entscheidung stand bisher nur dort und in der Teststrategie der `CLAUDE.md`.

Die Analyse in #211 zeigt die Folgen: Die E2E-Suite braucht rund 5 Minuten, die Testzeit entsteht durch die Zahl der Testläufe (Median 1,5 s je Test), nicht durch einzelne langsame Tests. Fälle, die nur eine einzelne Komponente prüfen (Anzeige, Dialog, Touch-Target), haben keine günstigere Ebene als einen Lauf gegen Server und Datenbank, auf beiden Viewports.

Die Komponenten des Projekts sind dafür gut geeignet: Server Actions kommen als Props herein (`renameAction`, `remove`, `retry`), sie lassen sich im Test direkt übergeben.

## Alternativen

- **A. Kein neues Tooling.** UI bleibt E2E, nur reine Logik wandert in Unit- und Integrationstests. Keine neue Dependency, aber Anzeige- und Interaktionsfälle haben keinen billigeren Ort.
- **B. Vitest Browser Mode mit Playwright-Provider** (`@vitest/browser`, `@vitest/browser-playwright`, `vitest-browser-react`). Komponenten laufen in echtem Chromium innerhalb von Vitest, ohne App-Server und ohne Datenbank.
- **C. Testing Library mit jsdom oder happy-dom.** Sehr schnell, aber ohne Layout, Geometrie und echte Touch-Events. Fälle wie `sources-card-layout` und `more-sheet` sind damit nicht ersetzbar.
- **Playwright Component Testing.** Nicht stabil, wird nicht erwogen.

## Entscheidung

Option **B**. Entschieden vom User am 2026-12-20, ein anschließender Spike hat die Annahmen bestätigt.

Der Spike (Wegwerf-Projekt außerhalb des Repos, Vitest 5.1.2, Playwright 1.66.1, Chromium) hat zwei echte Komponenten getestet, `SourceCard` mit Löschdialog und `NotebookCard` mit Umbenennen-Dialog (`useActionState`, `next/link`). Ergebnis:

- 5 Testfälle in 2 Dateien laufen in etwa 1 s. Zum Vergleich: ein E2E-Fall braucht im Median 1,5 s und dazu Server, Datenbank und zwei Viewports.
- Layout ist prüfbar: Die Touch-Target-Fläche des Löschbuttons (Pseudo-Element, mindestens 44 px) wird im echten Browser gemessen. Entfernt man die Klasse, schlägt der Test fehl.
- Server Actions als Props lassen sich ohne Mock der Infrastruktur übergeben. Fehlermeldungen aus `useActionState` sind prüfbar.
- Für `next/link` und `next/navigation` braucht es Aliase auf kleine Attrappen. Server Components sind nicht renderbar und bleiben E2E-Fälle.
- Für echtes Styling lädt der Test `globals.css`. Das Projekt nutzt dafür bisher `@tailwindcss/turbopack`, das nur in Next läuft. Der Browser-Modus braucht zusätzlich `@tailwindcss/vite`.

Neue Dev-Dependencies: `@vitest/browser`, `@vitest/browser-playwright`, `vitest-browser-react` und `@tailwindcss/vite` (alle MIT). Playwright und Chromium sind schon vorhanden. Das Einrichten selbst (Konfiguration, Skript, CI, Coverage für `.tsx`) ist #224.

Dieses ADR ersetzt die undokumentierte Regel „Komponenten nur per E2E". Es hebt kein früheres ADR auf.

## Konsequenzen

- UI-Fälle, die eine einzelne Komponente betreffen, bekommen einen Ort unterhalb von E2E. Welcher Fall wohin gehört, regelt [docs/e2e-guidelines.md](../e2e-guidelines.md).
- Vier neue Dev-Dependencies. Der Browser-Modus braucht Chromium auch lokal, wie die E2E-Suite.
- Komponententests brauchen Attrappen für `next/*`. Sie bilden das Framework nach und können von ihm abweichen. Zusammenspiel mit Server, Cookies und Routing bleibt E2E.
- Die Entscheidung zu Coverage für `.tsx` (ein- oder ausgeschlossen, Schwellen) ist offen und wird in #224 getroffen. Bis dahin bleiben `.tsx` von der Coverage ausgenommen.
- Das Verlagern bestehender E2E-Fälle ändert Testcases und braucht je Gruppe eine Freigabe (#214).
