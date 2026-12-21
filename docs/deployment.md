# Deployment und Preview

Grundlage sind [ADR 0008](adr/0008-hosting-vercel-and-supabase.md) und [ADR 0012](adr/0012-environments.md). Bis M7 gibt es nur geschützte Previews, kein Production.

## Vercel

- Projekt `foot-noted`, Region `fra1` (`vercel.json`)
- Automatische Deployments von `main` sind abgeschaltet (`git.deploymentEnabled.main = false`)
- Deployment Protection (Vercel Authentication) ist aktiv: Ein anonymer Aufruf wird auf den Vercel-Login umgeleitet
- Das erste Deployment eines neuen Projekts landet standardmäßig in Production. Manuelle Deployments deshalb immer mit `vercel deploy --target=preview`
- Das Repository wird über die Vercel-GitHub-App verbunden (Vercel → Project → Settings → Git). Danach erzeugt jeder gepushte Branch ein geschütztes Preview

## Env-Variablen

| Variable | Wo | Scope |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` | Vercel | nur Preview, als Sensitive gesetzt |

`DATABASE_URL` zeigt im Preview auf den Transaction Pooler (Port 6543) von `foot-noted-dev`. Production-Variablen werden in M7 angelegt.

Alle übrigen Variablen sind optional und stehen mit Bedeutung und Defaults in der [Env-Tabelle der README](../README.md#env-variablen). Für ein Deployment mit KI-Zugängen kommen `CLOUDFLARE_ACCOUNT_ID` und `CLOUDFLARE_API_TOKEN`, `GROQ_API_KEY` und `KEY_ENCRYPTION_SECRET` hinzu (ohne den Secret lassen sich keine User-Keys speichern). `LLM_PROVIDER=fake` wird auf Production abgelehnt, `DEV_ALLOWED_ORIGINS` wirkt nur im Dev-Server.

## Build

`pnpm build` erzeugt vorher `.generated/about.json` mit Version (Commit-Hash aus `VERCEL_GIT_COMMIT_SHA` oder Git, Build-Datum) und den direkten Dependencies samt Lizenz für die Seite „Über foot-noted“. Die Lizenzprüfung steht in [license-audit.md](license-audit.md).

## Preview-Datenbank

Das Supabase-Projekt `foot-noted-dev` ist die Preview-Datenbank. Migrationen werden nach jedem Merge auf `main`, der `supabase/migrations/` ändert, per Workflow `Preview migrations` ausgerollt. Der Workflow lässt sich auch von Hand starten.

## GitHub Actions: Secrets und Variablen

| Name | Art | Inhalt |
| --- | --- | --- |
| `PREVIEW_DB_PASSWORD` | Secret | Datenbank-Passwort von `foot-noted-dev` |
| `PREVIEW_PROJECT_REF` | Variable | Project Ref von `foot-noted-dev` |
| `PREVIEW_DB_HOST` | Variable | Host des Session Poolers (`aws-0-eu-central-1.pooler.supabase.com`) |

Die CI-Jobs (`ci.yml`) brauchen keine davon: Sie laufen gegen eine frische lokale Supabase.
