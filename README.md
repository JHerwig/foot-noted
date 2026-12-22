# foot-noted

## Was ist das?

foot-noted ist ein NotebookLM light Clone: PDFs hochladen, Fragen dazu stellen und Antworten mit Zitaten erhalten, die zur Stelle im PDF führen.

Der Hauptpfad: Registrieren oder anmelden, ein Notebook anlegen (oder das Demo-Notebook kopieren), PDFs hochladen, eine Frage stellen, in der Antwort ein Zitat anklicken und im PDF an der markierten Stelle landen. Zitate werden serverseitig gegen die Quelle geprüft, es erscheinen nur bestätigte. Wer fragen will, braucht einen nutzbaren Zugang zum Sprachmodell: einen eigenen Claude-Key oder einen Zugang des Betreibers (siehe [docs/features.md](docs/features.md), F9). Den vollen Funktionsumfang beschreibt [docs/features.md](docs/features.md).

Der erste Prototyp mit dem Demo-Notebook ist unter dem Tag [prototype-demo-notebook](https://github.com/JHerwig/foot-noted/tree/prototype-demo-notebook) abrufbar.

## Voraussetzungen

- [Node.js](https://nodejs.org) 24 (siehe `.nvmrc`)
- [pnpm](https://pnpm.io) 11 (`corepack enable` genügt, die Version steht in `package.json`)
- Eine Docker-kompatible Runtime (Docker Desktop, Colima, Podman) für die lokale Datenbank
- Git

## Setup

```bash
pnpm install
pnpm exec playwright install chromium   # einmalig, für E2E- und Komponententests
pnpm db:start                           # startet die lokale Supabase in Docker
pnpm db:status                          # zeigt URL, Keys und Connection String
cp .env.example .env.local              # Werte aus `pnpm db:status` eintragen
pnpm db:seed                            # legt den Admin in der lokalen Datenbank an
```

In `.env.local` müssen mindestens `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `ADMIN_USERNAME` und `ADMIN_PASSWORD` stehen (das Passwort hat mindestens 12 Zeichen). Alles andere ist optional. Ohne Zugang des Betreibers (`CLOUDFLARE_*`, `GROQ_API_KEY`) startet die App ebenfalls, Fragen beantwortet sie dann nur mit Keys der User. Nach dem Start meldet sich der Admin mit `ADMIN_USERNAME` und `ADMIN_PASSWORD` auf `/login` an.

## Start

```bash
pnpm dev
```

Die App läuft danach auf http://localhost:3000. Die lokale Datenbank wird mit `pnpm db:stop` gestoppt und mit `pnpm db:reset` auf den Stand der Migrationen zurückgesetzt, siehe [docs/database.md](docs/database.md).

## Tests ausführen

```bash
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test             # Unit-, Integrations- und Komponententests (Chromium nötig, siehe oben)
pnpm test:components  # nur die Komponententests, im echten Browser ohne Datenbank
pnpm test:coverage    # mit Coverage-Schwellen (läuft die Datenbank, siehe oben)
pnpm test:e2e         # Playwright, Desktop und Mobil, baut und startet die App selbst
```

`pnpm test`, `test:integration`, `test:coverage` und `test:e2e` laufen immer gegen die lokale Supabase, auch wenn `.env.local` auf ein Cloud-Projekt zeigt ([ADR 0015](docs/adr/0015-tests-always-use-the-local-database.md)). Docker muss laufen. Läuft die lokale Supabase noch nicht, startet der Testlauf sie und stoppt sie danach wieder. Die Zugangsdaten nimmt er aus `supabase status`, `.env.local` bleibt unverändert, und das Konto `e2e` legt er selbst an. Das gilt nur für diese Befehle: Wer `vitest` oder `playwright` direkt aufruft, braucht eine lokale `.env.local`, sonst bricht der Lauf ab.

Alle Befehle stehen in [CLAUDE.md](CLAUDE.md#befehle). Die CI führt dieselben Schritte bei jedem Pull Request aus.

## Env-Variablen

Sie werden beim Start und beim Build mit Zod geprüft. Fehlt eine, bricht die App mit dem Namen der Variable ab. Vorlage ist [.env.example](.env.example).

| Variable | Bedeutung |
| --- | --- |
| `SUPABASE_URL` | URL der Supabase-API, lokal `http://127.0.0.1:54321`. Darf für `pnpm dev` auf ein Cloud-Projekt zeigen. Die Testbefehle ersetzen sie und die drei folgenden Variablen durch die Werte der lokalen Supabase; `pnpm db:seed` und `pnpm db:seed:e2e` nutzen immer die lokale Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable Key (früher „anon“) |
| `SUPABASE_SECRET_KEY` | Secret Key (früher „service_role“), nur serverseitig |
| `DATABASE_URL` | Postgres-Verbindung, in der Cloud über den Transaction Pooler |
| `MAX_ACCOUNTS` | Höchstzahl aller Accounts inkl. Admin und Testuser, Default 10 |
| `MAX_FILE_MB`, `MAX_PAGES`, `MAX_USER_STORAGE_MB` | Limits für hochgeladene PDFs, Defaults 20 MB pro Datei, 300 Seiten pro PDF, 100 MB Speicher pro User. Der Bucket erlaubt höchstens 20 MB |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `LLM_MODEL` | Zugang „Cloudflare“ (Workers AI, Free Tier des Betreibers). Beide Zugangswerte setzen oder keinen; ohne sie ist dieser Zugang nicht verfügbar. Ohne Zugang beantwortet die App nur mit Keys der User. Modell-Default `@cf/openai/gpt-oss-120b` |
| `KEY_ENCRYPTION_SECRET` | Verschlüsselt die API-Keys der Nutzer (32 zufällige Bytes, base64). Ohne ihn läuft die App, Keys lassen sich aber nicht speichern. Ein geänderter Wert macht gespeicherte Keys unlesbar |
| `GROQ_API_KEY`, `GROQ_MODEL` | Zugang „Groq“, getrennt von Cloudflare. Die Reihenfolge bestimmt der User auf der Profilseite, die Freigabe der Admin (siehe ADR 0020). Optional. Modell-Default `openai/gpt-oss-120b` |
| `LLM_PROVIDER`, `LLM_FAKE_DELAY_MS` | Nur für Tests: `fake` ersetzt die KI durch eine deterministische Attrappe (E2E setzt es selbst). Auf einer Production-Umgebung wird der Wert abgelehnt |
| `DEV_ALLOWED_ORIGINS` | Nur für `pnpm dev`: Hostnamen neben `localhost`, die den Dev-Server öffnen dürfen, kommagetrennt, ohne Schema und Port (z. B. `192.168.178.100` für einen Emulator). Ohne den Eintrag wird die Seite dort nicht hydriert. Optional |
| `RATE_LIMIT_SCALE` | Vervielfacht die Limits für Login und Registrierung, Default 1. Nur für Testläufe erhöhen (E2E setzt es selbst) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Admin-Account, angelegt von `pnpm db:seed`. Geänderte Werte wirken erst nach `pnpm db:reset` |

## Architekturüberblick

foot-noted ist eine Next.js-App (App Router) mit Supabase für Auth, Postgres und Storage. Der Code ist nach Feature gruppiert und darin nach Schicht ([docs/project-structure.md](docs/project-structure.md)):

- **Schichten:** `domain` (Fachregeln, ohne Framework, DB und SDKs), `application` (Use Cases und die Ports, die sie brauchen), `infrastructure` (Adapter für Supabase, Drizzle, LLM-Anbieter und PDF) und `ui` (React). Abhängigkeiten zeigen nach innen. `src/app` ist nur der Delivery-Mechanismus (Routen und Server Actions), `src/shared` enthält Code ohne Feature.
- **Features:** `auth` (Konten, Sessions, Profil), `notebooks` (inkl. Demo-Notebook), `sources` (PDF-Upload, Verarbeitung, Viewer-Daten), `chat` (Suche, Antworten, Zitate, Verlauf, gemeinsames Token-Kontingent), `keys` (verschlüsselte API-Keys der User), `access` (Zugänge mit Reihenfolge und Freigabe), `admin` (Userverwaltung) und `about` (Seite „Über foot-noted“).
- **Datenbank:** Schema, Row Level Security, Grants und Trigger stehen in `supabase/migrations`. Sicherheitseigenschaften hängen nicht allein am App-Code ([ADR 0006](docs/adr/0006-enforce-invariants-in-the-database.md)), siehe auch [docs/database.md](docs/database.md).
- **PDFs und Suche:** pdf.js verarbeitet Dateien in einem Child Process mit Zeit- und Speicherlimit ([ADR 0009](docs/adr/0009-pdf-processing-stack.md)). Gesucht wird per Postgres-Volltextsuche mit Query-Rewriting ([ADR 0010](docs/adr/0010-full-text-search-with-query-rewriting.md)), Antworten werden mit validierten Zitaten erzeugt ([ADR 0002](docs/adr/0002-generated-answers-with-citations.md)).
- **KI-Zugänge:** Das Sprachmodell steckt hinter einem Interface. Die Zugänge (eigener Claude-Key, Betreiber-Key, Cloudflare, Groq) sortiert der User auf der Profilseite ([ADR 0020](docs/adr/0020-accesses-with-order-and-approval.md)).
- **Hosting:** Vercel (`fra1`) und Supabase Cloud ([ADR 0008](docs/adr/0008-hosting-vercel-and-supabase.md), [docs/deployment.md](docs/deployment.md)).

Weiterführend: [docs/features.md](docs/features.md) (Funktionsumfang), [docs/design.md](docs/design.md) und [docs/ui-guidelines.md](docs/ui-guidelines.md) (Oberfläche), [docs/adr](docs/adr) (Entscheidungen) und [docs/roadmap.md](docs/roadmap.md) (Stand der Umsetzung).

## Lizenz

foot-noted steht unter der [MIT-Lizenz](LICENSE). Die Prüfung der Dependency-Lizenzen steht in [docs/license-audit.md](docs/license-audit.md).

## Bekannte Grenzen

- **Keine Texterkennung für Scans.** Nur Seiten mit Textebene lassen sich durchsuchen und zitieren. Reine Scans lehnt die App mit einer Meldung ab, in gemischten PDFs fehlen die Scan-Seiten ([ADR 0001](docs/adr/0001-pdf-processing-and-citation-highlighting.md)).
- **Nur PDFs.** URLs und Markdown-Dateien sind als Feature Preview sichtbar, aber deaktiviert, ebenso weitere KI-Provider.
- **Free-Tier-Limits.** Cloudflare Workers AI und Groq sind kostenlose Zugänge des Betreibers mit Rate Limits des Anbieters, die sich alle Nutzer dieses Zugangs teilen. Ist ein Zugang erschöpft, wird der nächste aktive versucht, sonst erscheint ein Hinweis ([ADR 0011](docs/adr/0011-free-tier-cloudflare-with-groq-fallback.md), [ADR 0020](docs/adr/0020-accesses-with-order-and-approval.md)). Beide Anbieter können Eingaben zum Training verwenden, die UI weist vor dem Upload darauf hin.
- **Token-Kontingent.** Wer den Betreiber-Key nutzt, teilt sich ein gemeinsames Kontingent, dessen Limit und Zeitfenster der Admin einstellt. Ist es aufgebraucht, geht die Frage an den nächsten Zugang. Für eigene Keys gilt es nicht.
- **Begrenzte Accounts und Speicher.** Höchstens `MAX_ACCOUNTS` Accounts (Default 10, [ADR 0003](docs/adr/0003-accept-registration-slot-exhaustion.md)), pro PDF 20 MB und 300 Seiten, pro User 100 MB.
- **Keine E-Mails.** „E-Mail verifizieren“ und „Passwort zurücksetzen“ sind deaktivierte Platzhalter. Registrierung und Login laufen über den Benutzernamen.
- **Kein Streaming.** Eine Antwort erscheint erst, wenn sie fertig und validiert ist.
- **Ein Admin vorgesehen.** Mehrere Admins teilen sich das Demo-Notebook, Randfälle dabei sind nicht geklärt ([ADR 0017](docs/adr/0017-one-admin-assumed-for-the-shared-demo.md)).
- **Geschützte Previews.** Bis Production aktiviert ist (#100), laufen nur Vercel-Previews hinter Deployment Protection ([docs/deployment.md](docs/deployment.md)).
