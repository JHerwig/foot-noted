# CLAUDE.md

Projektweite Entwicklungsregeln für foot-noted, einen NotebookLM-Klon.

## Scope

Nichts wird ohne Rücksprache gebaut. Das gilt für alles: Features, Refactorings, Dependencies, Tooling, Konfiguration, Architekturänderungen.

## Arbeitsweise

**Setup-Phase:** Bis zum Beginn von M0 brauchen Regeln, Doku, ADRs und Planung weder Issue noch Refinement. Ab M0 gelten alle Regeln ohne Ausnahme.

1. **Issue.** Nichts geschieht ohne GitHub Issue. Existiert keines, wird es zuerst angelegt. Das gilt auch für Bugfixes, Refactorings, Doku und triviale Änderungen.
   - **Nebenbefund im Review:** Fällt im Review ein Befund auf, der nicht zum bearbeiteten Issue gehört, wird dafür ein eigenes Issue angelegt und nicht im laufenden Branch behoben.
   - **Befund zum Issue:** Gehört der Befund zum bearbeiteten Issue, wird ein Issue-Kommentar ergänzt und der Befund direkt bearbeitet. Der Commit erfolgt erst nach Freigabe durch den User.
2. **Refinement.** Jedes Issue durchläuft vor Bearbeitung den Skill `issue-refine`. Umgesetzt wird nur, was danach `ready` ist.
3. **Verstehen.** Anforderung und betroffenen Code lesen. Bei Unklarheiten fragen statt raten.
4. **Planen.** Alles, was mehr als eine triviale Änderung ist, bekommt vorab einen Plan unter `.claude/plans/`.
5. **Klein schneiden.** Vertikale Slices, die jeweils lauffähig und getestet sind.
6. **Test-first.** Red → Green → Refactor.
7. **Verifizieren.** Checks ausführen und bei UI-Änderungen die App tatsächlich bedienen. Nichts als fertig melden, was nicht gelaufen ist.
8. **Entscheidungen festhalten.** Jede wichtige Entscheidung wird als ADR festgehalten, z. B. Wahl von Framework, Datenbank, KI-Anbieter, größeren Libraries, Architekturmustern oder fachlichem Verhalten mit Trade-offs. Ablage als kurzes ADR unter `docs/adr/` (Kontext, Alternativen, Entscheidung, Konsequenzen). Ein akzeptiertes ADR wird nie inhaltlich umgeschrieben: Eine geänderte Entscheidung bekommt ein neues ADR (`supersedes NNNN`), am alten ändert sich nur der Status (`Superseded by NNNN`).

## Techstack

| Bereich | Wahl | Entscheidung |
| --- | --- | --- |
| App | Next.js (App Router), React, TypeScript | [ADR 0004](docs/adr/0004-nextjs-without-nestjs.md) |
| Auth | Supabase Auth, abgesichert mit RLS und DB-Triggern | [ADR 0005](docs/adr/0005-supabase-auth.md), [ADR 0006](docs/adr/0006-enforce-invariants-in-the-database.md) |
| Datenbank und Dateien | Supabase Postgres mit Drizzle, Supabase Storage | [ADR 0008](docs/adr/0008-hosting-vercel-and-supabase.md) |
| Hosting | Vercel (`fra1`), Supabase Cloud (`eu-central-1`) | [ADR 0008](docs/adr/0008-hosting-vercel-and-supabase.md), [ADR 0012](docs/adr/0012-environments.md) |
| PDF | pdf.js im Child Process, react-pdf | [ADR 0009](docs/adr/0009-pdf-processing-stack.md) |
| Suche | Postgres-Volltextsuche mit Query-Rewriting | [ADR 0010](docs/adr/0010-full-text-search-with-query-rewriting.md) |
| LLM | Claude; Free Tier über Cloudflare Workers AI mit Groq als Fallback; keine Subscription | [ADR 0007](docs/adr/0007-no-subscription-usage-free-tier-provider.md), [ADR 0011](docs/adr/0011-free-tier-cloudflare-with-groq-fallback.md) |
| UI | Tailwind CSS v4, shadcn/ui | |
| Validierung | Zod | |
| Tests und CI | Vitest (inkl. Browser Mode), Playwright, GitHub Actions | [ADR 0014](docs/adr/0014-component-tests-with-vitest-browser-mode.md) |
| Tooling | pnpm, ESLint, Prettier | |

Abweichungen vom Stack nur nach Rücksprache und mit neuem ADR. Stackspezifische Regeln stehen in [docs/best-practices.md](docs/best-practices.md).

## Architektur

- Trennung in UI, Anwendungslogik (Use Cases), Domäne und Infrastruktur. Abhängigkeiten zeigen nach innen.
- Die Domäne kennt weder Framework noch Datenbank noch KI-SDK.
- Externe Dienste (LLM, Embeddings, Storage, PDF-Parsing, DB) liegen hinter eigenen Interfaces und sind in Tests austauschbar.
- Code wird nach Feature gruppiert (`notebooks`, `sources`, `chat`, `auth`), darin nach Schicht.
- Keine zirkulären Abhängigkeiten.
- Next.js ist Delivery-Mechanismus: Use Cases und Domäne importieren weder `next/*` noch Supabase, Drizzle oder ein LLM-SDK.
- Bewährte Libraries für gelöste Probleme (Auth, Hashing, PDF-Parsing, Validierung). Selbst gebaut wird die fachliche Logik.

## Code

- Sprache: Code, Bezeichner, Kommentare und Commits auf Englisch. UI-Texte und Dokumentation (inkl. ADRs, Issues und PRs) auf Deutsch. Technische Fachbegriffe werden nicht übersetzt.
- Strikte Typisierung. Kein `any` bzw. Äquivalent, keine unbegründeten Casts oder Lint-Suppressions.
- Aussagekräftige Namen, kleine Funktionen mit einer Verantwortung, frühe Returns.
- Richtwerte: Funktionen ≤ 40 Zeilen, Dateien ≤ 300 Zeilen. Bei Überschreitung Aufteilung prüfen.
- DRY ab dem zweiten echten Vorkommen. Keine Abstraktion auf Vorrat.
- Keine Magic Numbers oder Strings. Konfiguration typisiert und zentral, Env-Variablen beim Start validiert.
- Kommentare erklären das Warum, nicht das Was.
- Kein toter Code, kein auskommentierter Code, keine Debug-Ausgaben, keine TODOs ohne Issue.
- Neue Dependencies nur mit Begründung und kompatibler Lizenz.

## Fehlerbehandlung

- Erwartbare Fehler (kaputtes PDF, keine passende Stelle, LLM-Timeout, Rate Limit) sind typisiert und explizit behandelt.
- Keine verschluckten Exceptions.
- Nutzer sehen eine verständliche Meldung mit Handlungsoption, nie Stacktraces oder interne Details.
- Jede asynchrone UI-Ansicht hat Loading-, Empty- und Error-State.

## Tests

- **Unit:** Domäne und Use Cases, ohne I/O.
- **Integration:** API-Endpunkte, Repositories, Auth und Autorisierung.
- **Komponente:** Darstellung und Interaktion einzelner Komponenten im echten Browser, ohne Server und Datenbank, siehe [ADR 0014](docs/adr/0014-component-tests-with-vitest-browser-mode.md). Dateien heißen `*.browser.test.tsx`.
- **E2E:** Hauptpfad (Login → Notebook → Upload → Frage → Zitat → Sprung zur Quelle) auf Desktop und Mobile. Weitere Fälle nur, wenn sie keine günstigere Ebene haben, und auf Mobile nur bei Responsive-Bezug. Regeln in [docs/e2e-guidelines.md](docs/e2e-guidelines.md).
- **Coverage:** mindestens 90 % Lines und 85 % Branches, in CI erzwungen. Domäne und Use Cases: 100 %. Ausschlüsse nur begründet.
- Getestet wird Verhalten über öffentliche Interfaces, keine Implementierungsdetails.
- Negativ- und Randfälle gehören dazu, insbesondere Zugriff auf fremde Ressourcen.
- Tests sind deterministisch und unabhängig. Keine echten LLM-Aufrufe in der Testsuite.
- Jeder Bugfix beginnt mit einem fehlschlagenden Test.
- Tests werden nie abgeschwächt, übersprungen oder gelöscht, um einen Build grün zu bekommen.
- Neue Testcases dürfen ohne Genehmigung angelegt werden. Ein bestehender Testcase wird nie ohne ausdrückliche Genehmigung des Users geändert. Jede Änderung wird vorab per GitHub Issue mit Begründung angefragt.
- Imports in Tests dürfen jederzeit angepasst werden, etwa bei Verschiebungen oder Umbenennungen von Modulen. Testfunktionen, Testnamen, Setup und Assertions bleiben davon ausgenommen und unterliegen der Regel oben.
- Der Test-Change-Guard in der CI schlägt nur bei geänderten oder gelöschten Testcases an. Neue Testcases (auch in bestehenden Dateien) und Import-Änderungen lässt er durch. Er erkennt Zeilenänderungen, eine zusätzliche Zeile innerhalb eines bestehenden Testcases erkennt er nicht, das bleibt verboten.
- Schlägt die Regel „bestehende Tests nicht ändern“ fehl, etwa weil der Test-Change-Guard in der CI anschlägt, werden nicht eigenmächtig neue Testcases oder Testdateien angelegt, um sie zu umgehen. Stattdessen wird beim User nachgefragt, wie vorgegangen werden soll.

## Sicherheit

- Autorisierung wird serverseitig bei **jedem** Zugriff auf Notebooks, Quellen, Dateien und Chats geprüft (Ownership). IDs vom Client sind nicht vertrauenswürdig.
- Authentifizierung und Passwort-Hashing (bcrypt) über Supabase Auth, siehe [ADR 0005](docs/adr/0005-supabase-auth.md). Sessions in `HttpOnly`-, `Secure`-, `SameSite`-Cookies. CSRF-Schutz und Rate Limiting auf Login.
- Die Supabase-APIs sind öffentlich erreichbar. Keine Sicherheitseigenschaft hängt allein am App-Code: RLS auf jeder Tabelle, Default Deny, Invarianten per Grants, Policies oder Trigger.
- Secret Key und direkte DB-Zugangsdaten existieren nur serverseitig und nie in `NEXT_PUBLIC_*`.
- Uploads: Typ per Magic Bytes prüfen, Größe und Seitenzahl begrenzen, serverseitig generierte Dateinamen, Ablage in einem privaten Storage-Bucket. PDFs werden nur im Child Process mit Zeit- und Speicherlimit geparst.
- Alle Eingaben an der Systemgrenze per Schema validieren. Nur parametrisierte Queries.
- PDF-Inhalte und LLM-Antworten sind untrusted: Prompt Injection berücksichtigen, Ausgaben vor dem Rendern sanitizen, Zitate serverseitig gegen die Quelle validieren.
- Keine Secrets im Repo oder im Client-Bundle. `.env` ist ignoriert, `.env.example` gepflegt.
- Keine Dokumentinhalte, Passwörter oder Tokens in Logs.

## UI

- [docs/ui-guidelines.md](docs/ui-guidelines.md) ist für jede UI-Arbeit verpflichtend. Screens und Design Tokens stehen in [docs/design.md](docs/design.md).
- Mobile-first, benutzbar ab 360 px Breite.
- Semantisches HTML, per Tastatur bedienbar, sichtbarer Fokus, ausreichender Kontrast (WCAG 2.1 AA).
- Wiederkehrende UI wird zu gemeinsamen Komponenten, Styling über zentrale Design Tokens.

## Git

- [Conventional Commits](https://www.conventionalcommits.org/) auf Englisch (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`).
- Kleine, atomare Commits: eine logische Änderung, jeder Commit baut und ist grün.
- Kleine PRs: ein Issue pro PR, in einem Durchgang reviewbar. Wird ein PR zu groß, wird das Issue in Sub-Issues geschnitten.
- Nachvollziehbarer Verlauf: keine `wip`- oder `fix stuff`-Commits.
- Ein Branch pro Issue nach dem Schema `<type>/<issue>-<slug>`, z. B. `feat/22-pdf-upload`.
- Gemergt wird per Merge-Commit, ohne Squash und ohne Rebase-Merge ([ADR 0013](docs/adr/0013-merge-commits-and-pr-stacks.md)). „Fix vom Fix"-Commits werden vorher auf dem Branch zusammengefasst. Die Historie von `main` wird nie umgeschrieben.
- Gestapelte PRs (Stack `main ← A ← B ← C`):
  - Der neue Branch entsteht vom Stand des Vorgängers, die Base des PRs ist der Vorgänger-Branch.
  - Gemergt wird strikt von unten nach oben. Danach wird die Base des nächsten PRs auf `main` gesetzt.
  - Änderungen an einem unteren Branch werden per `git rebase --update-refs` über den Stack gezogen und mit `--force-with-lease` gepusht. Nie den Vorgänger per `git merge` in einen oberen Branch mergen.
  - Nach dem Merge eines Vorgängers werden die oberen Branches nicht auf `main` rebased.
  - Force-Push nur auf Feature-Branches, nie auf `main`.
- Regeländerungen (CLAUDE.md, Richtlinien unter `docs/`) sind immer ein eigener Commit, nie mit Feature-Code gemischt. Der Commit-Body nennt den Auslöser.
- Commit und Push nur nach Freigabe durch den User.

## Definition of Done

- [ ] Issue vorhanden und durch `issue-refine` gelaufen
- [ ] Akzeptanzkriterien des Issues erfüllt, Scope nicht überschritten
- [ ] Format, Lint, Typecheck und Build grün
- [ ] Alle Tests grün, Coverage-Schwellen eingehalten
- [ ] Fehlerfälle behandelt und getestet
- [ ] Autorisierung geprüft, falls Nutzerdaten betroffen sind
- [ ] Auf Mobile geprüft, falls UI betroffen ist
- [ ] README, `.env.example` und ADRs aktuell

## Dokumentation

Das README muss einer fremden Person ohne Vorwissen genügen: Was ist das, Voraussetzungen, Setup, Start, Tests ausführen, Env-Variablen, Architekturüberblick, bekannte Grenzen.

## Befehle

Alle Befehle laufen mit pnpm. Eine laufende Docker-Runtime ist für `db:*`, `test`, `test:integration`, `test:coverage` und `test:e2e` nötig. Die Testbefehle nutzen immer die lokale Supabase und starten sie bei Bedarf ([ADR 0015](docs/adr/0015-tests-always-use-the-local-database.md)).

| Zweck | Befehl |
| --- | --- |
| Install | `pnpm install` |
| Dev | `pnpm dev` |
| Build | `pnpm build` |
| Format prüfen / anwenden | `pnpm format:check` / `pnpm format` |
| Lint | `pnpm lint` |
| Typecheck | `pnpm typecheck` |
| Test (Unit, Integration, Komponente) | `pnpm test`, einzeln `pnpm test:unit`, `pnpm test:integration`, `pnpm test:components` |
| Coverage | `pnpm test:coverage` |
| E2E | `pnpm test:e2e` |
| Lokale Datenbank | `pnpm db:start`, `db:stop`, `db:reset`, `db:status`, `db:seed`, `db:new <name>` |
