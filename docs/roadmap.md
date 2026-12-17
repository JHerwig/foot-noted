# Roadmap

## Setup-Phase

Keine Issue-Pflicht für Regeln, Doku, ADRs und Planung. Direkte Commits auf `main`.

### 1. Repo

Kopiert ein GitHub-Template nicht mit.

- [x] Repo anlegen, Default-Branch `main`
- [x] Issue-Labels anlegen (Skill `gh-init`)
- [x] Prüfen, ob der Skill `issue-refine` lokal verfügbar ist (von CLAUDE.md vorausgesetzt, liegt nicht im Repo, Bezug über [JHerwig/AI-Skills](https://github.com/JHerwig/AI-Skills))

### 2. Projekt definieren

- [x] Ziel, Scope und Nicht-Ziele festlegen
- [x] Featureset dokumentieren (`docs/features.md`)
- [x] UI-Design mit klickbarem Mockup festlegen und in `docs/design.md` festhalten
- [x] Riskante Annahmen mit einem [Prototyp](https://github.com/JHerwig/foot-noted-prototype) prüfen
- [x] Techstack besprechen und als ADRs festhalten
- [x] Claude-Regeln (`CLAUDE.md`) anpassen und erweitern
- [x] Coding-Richtlinien (`docs/`) anpassen und erweitern

### 3. Übergang zu M0

- [ ] Milestones anlegen, Features als Issues erfassen
- [ ] Issues für M0 und M1 refinen
- [ ] Alles committen und pushen
- [ ] Zuletzt `scripts/github-setup.sh` ausführen: Merge nur per Rebase, Label `test-change-approved`, Branch Protection. Danach sind keine direkten Pushes auf `main` mehr möglich.

## M0: Fundament

Ab hier gelten alle Regeln: Issue, Refinement, Branch, PR.

- [ ] Projektgerüst, inkl. stackspezifischer Einträge in `.gitignore`
- [ ] Lint, Format und Typecheck
- [ ] Test-Infrastruktur mit Coverage-Schwellen
- [ ] CI-Pipeline
- [ ] CI-Checks und Test-Guard in der Branch Protection als Pflicht setzen
- [ ] Typisierte Konfiguration mit `.env.example`
- [ ] Befehle in CLAUDE.md eintragen
- [ ] Environments einrichten: Supabase CLI lokal und in CI, Cloud-Projekt `foot-noted-preview` ([ADR 0012](adr/0012-environments.md))
- [ ] Automatische Production-Deployments bis M4 abschalten
- [ ] Erstes Deployment als geschütztes Preview, inkl. Actions-Secrets und -Variablen

## M1: Walking Skeleton

Ein durchgängiger, deployter Durchstich, noch ohne Politur.

- [ ] Den wichtigsten User Flow festlegen
- [ ] Diesen Flow minimal durch alle Schichten umsetzen (UI bis Datenbank)
- [ ] Erste echte API-Verbindung: Cloudflare Workers AI, Key aus den Env-Variablen ([ADR 0011](adr/0011-free-tier-cloudflare-with-groq-fallback.md)). Bis M4 nur geschützte Previews, vorher gibt es keinen Tokenschutz.
- [ ] E2E-Test für den Flow, Desktop und Mobile

## Feature-Meilensteine

Details stehen in [features.md](features.md). Persistenz, Fehlerfälle und Mobile haben keinen eigenen Meilenstein, sie gehören in jeden davon.

- [ ] M2: Authentifizierung (F1)
- [ ] M3: Notebooks (F2)
- [ ] M4: API-Keys und Token-Limits (F9), inkl. Groq-Fallback. Danach Supabase-Projekt `foot-noted` anlegen und Production aktivieren.
- [ ] M5: Quellen (F3)
- [ ] M6: Fragen und Antworten (F4)
- [ ] M7: Zitatnavigation (F5)
- [ ] M8: Feature Previews (F10)

Ein Meilenstein ist fertig, wenn:

- ein User etwas kann, das vorher nicht ging
- er in vertikale Slices als Issues geschnitten wurde
- Tests, Persistenz (F6), Fehlerfälle (F7) und Mobile (F8) enthalten sind
- er deployt und dort einmal durchgespielt wurde

## Release

- [ ] Security- und Lizenz-Audit
- [ ] Accessibility prüfen (WCAG 2.1 AA)
- [ ] README fertigstellen und mit einem frischen Clone testen

## Abgabe

- [ ] Evals für die Antwortqualität: Test-PDFs, Fragen mit erwarteter Fundstelle, Trefferquote
- [ ] Kostenschutz: mindestens ein hartes Ausgabenlimit beim KI-Provider
- [ ] Repository öffentlich schalten
- [ ] Testzugang mit Benutzername und Passwort auf dem Deployment anlegen
- [ ] Alle Links in einem Inkognito-Fenster prüfen
- [ ] Über den persönlichen Link abgeben

## Optional

Alles, was den Release nicht blockieren darf.

- [ ] Texterkennung für gescannte Seiten
- [ ] Projects-Board anlegen (Skill `gh-init`)
- [ ] Backup und Fehler-Monitoring für Produktion

## Laufend

- Entscheidungen als ADR festhalten
- Verbesserungen an Regeln und Tooling ins Template zurückspielen
