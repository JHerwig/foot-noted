# foot-noted

## Was ist das?

foot-noted ist ein NotebookLM light Clone: PDFs hochladen, Fragen dazu stellen und Antworten mit Zitaten erhalten, die zur Stelle im PDF führen.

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
pnpm db:seed                            # legt den Admin an
pnpm db:seed:e2e                        # legt das Konto für E2E und Integrationstests an
```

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
pnpm test:e2e         # Playwright, Desktop und Mobil, baut und startet die App selbst, nur gegen eine lokale Datenbank
```

Alle Befehle stehen in [CLAUDE.md](CLAUDE.md#befehle). Die CI führt dieselben Schritte bei jedem Pull Request aus.

## Env-Variablen

Sie werden beim Start und beim Build mit Zod geprüft. Fehlt eine, bricht die App mit dem Namen der Variable ab. Vorlage ist [.env.example](.env.example).

| Variable | Bedeutung |
| --- | --- |
| `SUPABASE_URL` | URL der Supabase-API, lokal `http://127.0.0.1:54321`. `pnpm test:e2e` und `pnpm db:seed:e2e` brechen ab, wenn sie nicht auf `127.0.0.1`, `localhost` oder `[::1]` zeigt |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable Key (früher „anon“) |
| `SUPABASE_SECRET_KEY` | Secret Key (früher „service_role“), nur serverseitig |
| `DATABASE_URL` | Postgres-Verbindung, in der Cloud über den Transaction Pooler |
| `MAX_ACCOUNTS` | Höchstzahl aller Accounts inkl. Admin und Testuser, Default 10 |
| `MAX_FILE_MB`, `MAX_PAGES`, `MAX_USER_STORAGE_MB` | Limits für hochgeladene PDFs, Defaults 20 MB pro Datei, 300 Seiten pro PDF, 100 MB Speicher pro User. Der Bucket erlaubt höchstens 20 MB |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `LLM_MODEL` | Free-Tier-KI des Betreibers (Cloudflare Workers AI). Beide Zugangswerte setzen oder keinen; ohne sie läuft die App, beantwortet aber keine Fragen. Modell-Default `@cf/openai/gpt-oss-120b` |
| `LLM_PROVIDER`, `LLM_FAKE_DELAY_MS` | Nur für Tests: `fake` ersetzt die KI durch eine deterministische Attrappe (E2E setzt es selbst). Auf einer Production-Umgebung wird der Wert abgelehnt |
| `RATE_LIMIT_SCALE` | Vervielfacht die Limits für Login und Registrierung, Default 1. Nur für Testläufe erhöhen (E2E setzt es selbst) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Admin-Account, angelegt von `pnpm db:seed`. Geänderte Werte wirken erst nach `pnpm db:reset` |

## Architekturüberblick

## Bekannte Grenzen
