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

- [x] Milestones anlegen, Features als Issues erfassen
- [x] Issues für M0 und M1 refinen
- [x] Alles committen und pushen
- [x] Zuletzt `scripts/github-setup.sh` ausführen: Merge nur per Merge-Commit ([ADR 0013](adr/0013-merge-commits-and-pr-stacks.md)), Label `test-change-approved`, Branch Protection. Danach sind keine direkten Pushes auf `main` mehr möglich.

## M0: Fundament

Ab hier gelten alle Regeln: Issue, Refinement, Branch, PR.

- [x] Projektgerüst, inkl. stackspezifischer Einträge in `.gitignore`
- [x] Lint, Format und Typecheck
- [x] Test-Infrastruktur mit Coverage-Schwellen
- [x] CI-Pipeline
- [x] CI-Checks und Test-Guard in der Branch Protection als Pflicht setzen
- [x] Typisierte Konfiguration mit `.env.example`
- [x] Befehle in CLAUDE.md eintragen
- [x] Environments einrichten: Supabase CLI lokal und in CI, Cloud-Projekt `foot-noted-preview` ([ADR 0012](adr/0012-environments.md))
- [x] Automatische Production-Deployments bis M7 abschalten
- [x] Erstes Deployment als geschütztes Preview, inkl. Actions-Secrets und -Variablen

## M1: Walking Skeleton

Die Oberfläche steht als klickbares, deploytes Gerüst analog zum Mockup (siehe [design.md](design.md)), mit Datenbankanbindung. Auth und die Anbindung der KI-API gehören nicht dazu, sie kommen in späteren Meilensteinen.

- [x] Login-Screen und Login, ohne echte Verifikation gegen die Datenbank
- [x] Logout
- [x] Seitennavigation zwischen den Screens aus dem Mockup, Desktop und Mobil
- [x] Dark und Light Theme, Default ist die Systemeinstellung
- [x] Responsive Design ab 360 px
- [x] Datenbankanbindung, lokal und im Preview
- [x] E2E-Test: Login, Navigation, Theme und Logout, Desktop und Mobil

## Feature-Meilensteine

Details stehen in [features.md](features.md). Persistenz, Fehlerfälle und Mobile haben keinen eigenen Meilenstein, sie gehören in jeden davon.

- [x] M2: Authentifizierung (F1)
  - [x] Registrierung mit Account-Limit, Login und Logout mit geschützten Routen
  - [x] Rate Limiting auf Login und Registrierung
  - [x] Profiltabelle mit Rollen, RLS und Admin-Seeding, Protected User
  - [x] Profil: Passwort und E-Mail ändern, Konto löschen
  - [x] Platzhalter-Login und seine Tests entfernen (#120)
- [x] M3: Notebooks (F2), ohne Demo-Notebook
  - [x] Notebooks auflisten und anlegen (#75)
  - [x] Notebook umbenennen (#76)
  - [x] Notebook löschen (#77)
- [x] M4: Quellen (F3)
  - [x] PDF-Upload per Signed URL mit Validierung und Limits (#78)
  - [x] Speicherkontingent pro User statt Quellenanzahl-Limit (#157)
  - [x] Textextraktion im Child Process (#79)
  - [x] Chunking und Volltextindex (#80)
  - [x] Quellenliste mit Status und Originaldatum (#81)
  - [x] Quelle löschen (#82)
  - [x] Kaputte, geschützte und gescannte PDFs behandeln (#83)
  - [x] Mobil: Button „#Quellen“ mit Edit-Icon und Quellenanzahl als Badge (#201)
  - [x] Quellen-Spalte: Desktop-Breite zwischen Min und Max (#202)
  - [x] Mehrere PDFs gleichzeitig in der Dateiauswahl hochladen (#205)
  - [x] PDF-Upload-Button auf Desktop als Drop-Feld (#206)
  - [x] Quellen-Spalte: nur den Speicher des eigenen Notebooks als belegt anzeigen (#209)
- [x] M5: Fragen und Antworten (F4), mit erster echter API-Verbindung über Cloudflare Workers AI ([ADR 0011](adr/0011-free-tier-cloudflare-with-groq-fallback.md), abgelöst durch [ADR 0020](adr/0020-accesses-with-order-and-approval.md))
  - [x] LLM-Interface mit Cloudflare-Adapter und Test-Fake (#84)
  - [x] Suche mit Query-Rewriting über alle Quellen (#85)
  - [x] Suchergebnisse in Bereiche gliedern: Treffer, Widersprüche, Fehler (#208)
  - [x] Antwort mit serverseitig validierten Zitaten (#86)
  - [x] Widersprüchliche Quellen darstellen (#87)
  - [x] Persistenter Verlauf mit Folgefragen (#88)
  - [x] Teilausfälle und Providerfehler behandeln (#89)
  - [x] Treffer in erfolgreich, unsicher und widersprüchlich einteilen (#242)
- [x] M6: Zitatnavigation (F5) und Demo-Notebook (aus F2, ein Admin baut es in der App, [ADR 0016](adr/0016-admin-crafted-demo-instead-of-generated.md))
  - [x] PDF-Viewer mit Seitennavigation (#90)
  - [x] PDF-Viewer: Zoom per Slider und Verschieben der Seite per Maus (#251)
  - [x] Vom Zitat zur markierten Stelle (#91)
  - [x] Demo-Notebook (#92)
    - [x] Geteiltes Demo per RLS für alle Admins, ADR 0016 (#257)
    - [x] Admin-Karte und leeres Demo-Notebook anlegen (#258)
    - [x] User kopiert das Demo mit Dateien und Verlauf (#260)
    - [x] Schalter „Als Demo verwenden“ im Dialog zum Umbenennen (#263)
    - [x] Andere Admins laden hoch, löschen und fragen im geteilten Demo (#259)
    - [x] Löschen des geteilten Demos mit zusätzlicher Warnung (#261)
  - [x] E2E-Hauptpfad inkl. Reload, Desktop und Mobil (#93)
- [x] M7: API-Keys und Token-Limits (F9), inkl. Groq-Fallback.
  - [x] Groq als eigener Zugang (#96)
  - [x] API-Keys verschlüsselt speichern (#94)
  - [x] Claude-Adapter und Key-Reihenfolge (#95)
  - [x] Admin: Userübersicht und Aktionen (#99)
  - [x] Gemeinsames Token-Kontingent für den Betreiber-Key (#97)
  - [x] Feste Provider-Kette und Free-Tier-Fallback entfernen (#298)
  - [x] Admin: Notebook-Zeilen und Notebook löschen (#304)
  - [x] Admin: User-Liste sortieren, filtern und paginieren (#305)
  - [x] E2E: Protected User kann Passwort nicht ändern, geschützt über die Userverwaltung (#179)
  - [x] Zugänge: Freigabe, Reihenfolge, Liste im Profil, Admin-Einstellung (#280)
  - [x] Wechsel zum nächsten Zugang bei fehlendem Guthaben (#279)
  - [x] Zugang wählen (#98)
- [x] M8: Feature Previews (F10)
  - [x] Vorschau „URLs als Datenquelle“ (#102)
  - [x] Vorschau „Markdown als Datenquelle“ (#158)
  - [x] Vorschau „Mehrere KI-Provider“ im Profil des Admins (#101)
- [x] M10: Refactoring, QoL und kleine Anpassungen. Sammelt Aufräumarbeiten, Komfortverbesserungen und kleine Korrekturen, die keinem Feature-Meilenstein gehören.
  - [x] Import-Aliase statt tiefer relativer Pfade (#185)
  - [x] `ButtonLink` statt `render={<Link />}` (#250)
  - [x] `db:seed` und `db:reset` schreiben nicht mehr in die Cloud-Datenbank (#266)
  - [x] Chat: Enter sendet die Frage ab, Shift+Enter fügt einen Zeilenumbruch ein (#240)
  - [x] Chat: Frage-Textfeld nach dem Absenden leeren (#241)
  - [x] Chat: „Gesucht nach“ nur anzeigen, wenn sie sich von der Frage unterscheidet (#281)
  - [x] Notebook: Quellen-Spalte auf Desktop ein- und ausklappen (#194)
  - [x] Desktop-Header: Dark/Light-Switch mit Sonne und Mond (#254)
  - [x] API-Key als Placeholder im Eingabefeld anzeigen (#278)
  - [x] Demo-Notebook: Schalter „Als Demo verwenden“ schaltet aus und tauscht (#276)
  - [x] Kleine UI-Änderungen (Sammel-Issue, #203)
  - [x] Admin-Userliste: Platz für den Löschen-Button reservieren (#313)
  - [x] Benutzerverwaltung: Seitenbezeichnungen im Plural (#314)
  - [x] Cloud-Datenbank: ungenutzte Spalte `profiles.preferred_agent` entfernen (#315)
  - [x] Notebooks: Action-Buttons auf jeder Notebook-Card unten rechts (#319)
  - [x] Sonne-Mond-Switch im Mehr-Sheet und im Profil statt „Dunkles Design“-Switch (#331)

Ein Meilenstein ist fertig, wenn:

- ein User etwas kann, das vorher nicht ging
- er in vertikale Slices als Issues geschnitten wurde
- Tests, Persistenz (F6), Fehlerfälle (F7) und Mobile (F8) enthalten sind
- er deployt und dort einmal durchgespielt wurde

## Release

- [ ] Production aktivieren (#100)
- [ ] Aufräumen des Rate Limits in dev und preview prüfen (#178)
- [ ] Manueller Test: Retry bei Teilausfällen (#247)
- [ ] Manueller Test: Zwei-Finger-Gesten im PDF-Viewer auf einem echten Smartphone (#256)
- [ ] Security- und Lizenz-Audit
- [ ] Accessibility prüfen (WCAG 2.1 AA)
- [x] README fertigstellen und mit einem frischen Clone testen (#301)

## Abgabe

- [ ] Evals für die Antwortqualität: Test-PDFs, Fragen mit erwarteter Fundstelle, Trefferquote
- [ ] Repository öffentlich schalten
- [ ] Testzugang mit Benutzername und Passwort auf dem Deployment anlegen
- [ ] Loom-Video aufnehmen: Anwendung, Vorgehen und Arbeitsablauf mit den KI-Werkzeugen. Ohne Anmeldung abrufbar.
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
