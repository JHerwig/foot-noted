# E2E-Suite: Laufzeiten und Sinnhaftigkeit (Issue #211)

Stand: 2026-12-20, Basis `main` @ 9e7fc0a. Reine Analyse, es wurde kein Testcase und keine Konfiguration geändert.

## 1. Wo die 5 Minuten bleiben

CI-Lauf 50579944529 (Job „E2E“):

| Schritt | Dauer | Anteil |
| --- | --- | --- |
| `pnpm db:start` (frisches Supabase) | 1:41 | 34 % |
| `pnpm test:e2e`, davon Tests 2:36 (2 Worker) | 2:39 | 53 % |
| Playwright-Install | 0:27 | 9 % |
| Setup, Checkout, Seeds, Rest | 0:20 | 4 % |

Die Tests sind nur gut die Hälfte des Jobs. Mehr als 2 Minuten stecken in Infrastruktur, die mit Testzahl nichts zu tun hat.

## 2. Messung der Spec-Dauern

**Methode und Grenzen.** Playwright-JSON-Reporter, lokal gegen eine lokale Supabase, 2 Worker, Build wie in der CI. Kein einzelner Lauf war vollständig grün: Die lokale Supabase fiel zwischen den Läufen mehrfach in einen Zustand, in dem Auth mit „Database error checking email“ antwortete, und in einem Lauf blieb ein alter Server auf Port 3100 stehen (Timeouts von 30 s). Deshalb sind die Zahlen unten pro Testcase aus zwei Läufen zusammengesetzt: jeweils die Dauer aus dem Lauf, in dem der Test bestanden hat. Alle 202 nicht übersprungenen Tests haben so eine gültige Dauer. Plausibilitätscheck: Summe 343 s / 2 Worker = 2,9 min, CI hat 2,6 min gebraucht.

Der Worktree basiert auf `main`. `sources-edit-mode.spec.ts` (11 Tests, Branch `feat/201-sources-edit-mode`) ist darin nicht enthalten und kommt auf `main` noch dazu.

Median pro Testcase: **1,5 s**. Es gibt keine einzelnen Ausreißer, der langsamste gültige Test braucht etwa 7 s. Die Laufzeit entsteht durch die Anzahl (214 Testläufe), nicht durch einzelne langsame Tests.

| Spec | Desktop s (Tests) | Mobile s (Tests) | Skips |
| --- | --- | --- | --- |
| sources-list | 20,4 (9) | 23,2 (10) | 1 |
| sources-multi-upload | 17,4 (8) | 12,4 (5) | 3 |
| sources-upload | 14,9 (8) | 13,9 (8) | |
| sources-failures | 13,3 (8) | 13,4 (8) | |
| chat-search | 13,8 (4) | 11,5 (4) | |
| notebooks | 13,6 (7) | 9,9 (7) | |
| sources-card-layout | 12,1 (7) | 8,9 (5) | 2 |
| navigation | 10,1 (3) | 4,8 (3) | |
| profile | 9,5 (4) | 6,4 (4) | |
| notebook-rename | 8,2 (4) | 3,5 (4) | |
| delete-account | 7,9 (5) | 4,9 (5) | |
| sources-delete | 7,2 (3) | 6,1 (3) | |
| register | 6,8 (5) | 5,5 (5) | |
| auth | 6,7 (5) | 3,0 (5) | |
| login | 6,2 (4) | 2,9 (4) | |
| notebook-delete | 5,8 (4) | 4,4 (4) | |
| field-requirements | 5,5 (4) | 1,9 (3) | 1 |
| sources-notebook-storage | 5,3 (2) | 4,6 (2) | |
| admin-access | 4,6 (2) | 1,8 (2) | |
| theme | 3,7 (4) | 3,2 (5) | 1 |
| more-sheet | – | 3,6 (4) | 4 |
| smoke | 0,4 (1) | 0,4 (1) | |
| **Summe** | **193** | **150** | 12 |

Die acht `sources-*`-Specs machen zusammen etwa 40 % der Testzeit aus (141 von 343 s).

## 3. Sinnhaftigkeit pro Spec

Maßstab ist CLAUDE.md: E2E ist der Hauptpfad (Login → Notebook → Upload → Frage → Zitat → Sprung zur Quelle) auf Desktop und Mobile. Alles andere gehört, wenn möglich, auf Unit-, Komponenten- oder Integrationsebene.

| Spec | Bewertung | Begründung |
| --- | --- | --- |
| smoke | behalten | 0,4 s |
| auth, login | behalten, Mobile nur für Logout | Session, Cookie, Replay von fremder Origin sind serverseitig. Das Verhalten ist auf Mobile identisch. Der Origin-Check wäre als Integrationstest billiger. |
| register | nur Desktop | Formularverhalten, keine Responsive-Logik |
| profile, delete-account | nur Desktop | Kein Layoutbezug. Die Mobile-Variante prüft nur das Gleiche noch einmal. |
| field-requirements | nur Desktop | Hover-Test ist schon Desktop-only, der Rest ist Formularlogik |
| theme | behalten, Mobile nur Sheet-Test | System- und Reload-Verhalten sind viewportunabhängig |
| admin-access, navigation, more-sheet | behalten auf beiden | Echte Responsive-Logik (Mehr-Sheet, Sidebar), billig |
| notebooks | Desktop, Mobile nur Karte öffnen | Zwei Tests (Quellenzahl, Speicher auf der Karte) sind Darstellung von Datenbankwerten, geeignet für Komponenten-/Integrationstest |
| notebook-rename, notebook-delete | Desktop, Mobile nur Touch-Target-Test | Dialoglogik ist viewportunabhängig |
| chat-search | behalten, Mobile reduzieren | Teil des Hauptpfads. Mobile genügt ein Durchlauf. |
| sources-upload | 2 bis 3 E2E behalten, Validierung verlagern | Nicht-PDF, Größenlimit, Kontingent sind Regeln des Upload-Use-Cases. Als Integrationstest schneller und deterministischer. |
| sources-failures | 2 E2E behalten, Rest verlagern | 8 Testläufe prüfen dieselbe UI mit verschiedenen Meldungstexten (Schleife über `REASONS`). Das ist eine Abbildung Grund → Text. |
| sources-list | Teilweise verlagern | Anzeige von Name, Status, Datum, Seitenzahl sind Komponententests. Behalten: Status ändert sich ohne Reload, Retry, fremde Quellen nie sichtbar (Autorisierung). |
| sources-delete, sources-notebook-storage | Desktop, Mobile streichen | Kein Layoutbezug. Speicheranzeige und Notebook-Löschung mit Bucket-Check sind eher Integrationstests. |
| sources-multi-upload | Desktop behalten | Drag-and-drop und Dateidialog sind browsertypisch. Mobile hat 3 Skips und braucht nur einen Durchlauf. |
| sources-card-layout | behalten | Reine CSS-Geometrie (Touch-Targets, Umbrüche). Das geht nur im echten Browser. Kein Ersatz auf anderer Ebene. |

Hinweis: Mehrere Specs prüfen sicherheitsrelevante Dinge (fremde Ressourcen). Wo sie verlagert werden, muss der Test auf der Zielebene wirklich die Autorisierung prüfen (Integrationstest gegen echte RLS), nicht nur gemockt.

## 4. Maßnahmen, priorisiert

Schätzung: Testzeit summiert 343 s, bei 2 Workern also etwa 172 s Wandzeit.

| # | Maßnahme | Ändert Testcases? | Gewinn (Wandzeit) | Aufwand |
| --- | --- | --- | --- | --- |
| 1 | Mobile-Projekt auf die Specs mit Responsive-Bezug einschränken (`testMatch` im Projekt) | nein | ca. 40 s (ca. 80 s Testzeit weniger) | klein |
| 2 | `supabase start -x` für nicht benötigte Services (Studio, imgproxy, pg_meta, edge-runtime, vector, analytics, pooler) | nein | 30 bis 60 s | klein, in der CI prüfen |
| 3 | Docker-Images und Playwright-Browser cachen | nein | 20 bis 40 s | klein |
| 4 | Build parallel zu `db:start` statt in `webServer` | nein | 15 bis 20 s | klein |
| 5 | Sign-in per `storageState` pro Worker statt UI-Login pro Test | ja (Support-Code, Setup) | unklar, 0,5 bis 1 s je Test, grob 30 bis 50 s Testzeit | mittel, erst nach Messung |
| 6 | Validierungs- und Anzeigefälle auf Integrations-/Komponententests verlagern (Abschnitt 3) | ja | 10 bis 20 s Wandzeit | mittel bis groß, je Test ein Issue |
| 7 | `workers: 4` oder Sharding | nein | wenig bei 4 Kernen (bereits 2 Worker), Sharding kostet je Shard 2 min Setup | nicht jetzt |

Erwartung mit 1 bis 4: Job von etwa 5:00 auf etwa 3:20. Mit 5 und 6 noch etwa eine halbe Minute weniger. Die Maßnahmen 1 bis 4 fassen keinen Testcase an und sind damit vom Test-Change-Guard nicht betroffen.

## 5. Weitere Befunde

1. **Gefahr durch `.env.local`.** `playwright.config.ts` lädt `.env.local`, die Specs legen und löschen Nutzer mit dem Secret Key. Zeigt `.env.local` auf eine Cloud-Supabase, läuft die Suite dagegen und `db:seed:e2e` legt dort einen Admin mit öffentlichen Zugangsdaten (`e2e` / `e2e-password`) an. Es gibt keinen Schutz davor. Vorschlag: Playwright und `seed-e2e-user.mjs` brechen ab, wenn `SUPABASE_URL` nicht auf `127.0.0.1`/`localhost` zeigt.
2. **Alter Server auf Port 3100.** Mit `reuseExistingServer: !isCi` nutzt Playwright lokal einen noch laufenden Server weiter, auch mit falschem Build oder falscher Env. Das kostete einen Messlauf.
3. **Lokale Supabase instabil nach Docker-Neustart.** Auth antwortet teils mit „Database error checking email“, bis der Stack neu gestartet ist. Nicht untersucht.
4. `LLM_FAKE_DELAY_MS = 1500` fällt in jedem Chat-Lauf an (Gesamteffekt klein, nur wenige Tests).

## 6. Vorgeschlagene Folge-Issues

- Config: Mobile-Projekt einschränken (Maßnahme 1).
- CI: Supabase-Services, Caching und paralleler Build (Maßnahmen 2 bis 4).
- Sicherheit: Guard gegen Nicht-lokale `SUPABASE_URL` in Playwright und `db:seed:e2e` (Befund 1).
- Teständerung (je mit Begründung, Freigabe nötig): Verlagerung der Fälle aus Abschnitt 3 sowie `storageState`.
