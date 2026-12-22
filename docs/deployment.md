# Deployment und Preview

Grundlage sind [ADR 0008](adr/0008-hosting-vercel-and-supabase.md) und [ADR 0012](adr/0012-environments.md). Branches erzeugen geschützte Previews, Production wird aus dem Branch `release` deployt ([ADR 0021](adr/0021-production-deploys-from-the-release-branch.md)).

## Vercel

- Projekt `foot-noted`, Region `fra1` (`vercel.json`)
- Die Git-Integration deployt weder `main` noch `release` (`git.deploymentEnabled`). Production deployt der Workflow `production.yml`
- Deployment Protection (Vercel Authentication) ist aktiv: Ein anonymer Aufruf wird auf den Vercel-Login umgeleitet
- Das erste Deployment eines neuen Projekts landet standardmäßig in Production. Manuelle Deployments deshalb immer mit `vercel deploy --target=preview`
- Das Repository wird über die Vercel-GitHub-App verbunden (Vercel → Project → Settings → Git). Danach erzeugt jeder gepushte Branch ein geschütztes Preview

## Env-Variablen

| Variable | Wo | Scope |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` | Vercel | nur Preview, als Sensitive gesetzt |

`DATABASE_URL` zeigt im Preview auf den Transaction Pooler (Port 6543) von `foot-noted-dev`. Für Production gelten dieselben Variablen mit den Werten von `foot-noted`, gesetzt nur für den Scope Production und als Sensitive.

Alle übrigen Variablen sind optional und stehen mit Bedeutung und Defaults in der [Env-Tabelle der README](../README.md#env-variablen). Für ein Deployment mit KI-Zugängen kommen `CLOUDFLARE_ACCOUNT_ID` und `CLOUDFLARE_API_TOKEN`, `GROQ_API_KEY` und `KEY_ENCRYPTION_SECRET` hinzu (ohne den Secret lassen sich keine User-Keys speichern). `LLM_PROVIDER=fake` wird auf Production abgelehnt, `DEV_ALLOWED_ORIGINS` wirkt nur im Dev-Server.

## Build

`pnpm build` erzeugt vorher `.generated/about.json` mit Version (Commit-Hash aus `VERCEL_GIT_COMMIT_SHA` oder Git, Build-Datum) und den direkten Dependencies samt Lizenz für die Seite „Über foot-noted“. Die Lizenzprüfung steht in [license-audit.md](license-audit.md).

`prebuild` bündelt außerdem den PDF-Extraktions-Worker mit `pdfjs-dist` nach `.generated/extract-worker.mjs` (`scripts/build-extract-worker.mjs`, [ADR 0022](adr/0022-bundle-the-extraction-worker.md)). Der Worker läuft als eigener Prozess, deshalb sieht ihn der File Tracer von Next.js nicht. Die Datei steht in `outputFileTracingIncludes` und ist das Einzige, was im Deployment dafür vorhanden sein muss. Stürzt der Worker ab, steht das Ende seiner stderr-Ausgabe im Server-Log (`PDF extraction worker crashed`). In der Tabelle `sources` steht dann nur `failure_reason = unknown`.

## Preview-Datenbank

Das Supabase-Projekt `foot-noted-dev` ist die Preview-Datenbank. Migrationen werden nach jedem Merge auf `main`, der `supabase/migrations/` ändert, per Workflow `Preview migrations` ausgerollt. Der Workflow lässt sich auch von Hand starten.

## Production

Der Branch `release` ist geschützt wie `main` (PR-Pflicht, dieselben Status Checks, kein Force-Push). Ein Release ist ein PR von `main` nach `release`. Der Merge startet `production.yml`: Zuerst spielt der Job `migrate` die Migrationen in `foot-noted` ein, danach deployt der Job `deploy` per `vercel deploy --prod`. Der Build läuft bei Vercel. Der Workflow lässt sich auch von Hand starten.

Migrationen laufen vor dem Deployment und müssen abwärtskompatibel zur vorherigen App-Version sein. Schlägt der Deploy-Job nach der Migration fehl, wird der Lauf wiederholt.

## GitHub Actions: Secrets und Variablen

| Name | Art | Inhalt |
| --- | --- | --- |
| `PREVIEW_DB_PASSWORD` | Secret | Datenbank-Passwort von `foot-noted-dev` |
| `PREVIEW_PROJECT_REF` | Variable | Project Ref von `foot-noted-dev` |
| `PREVIEW_DB_HOST` | Variable | Host des Session Poolers (`aws-0-eu-central-1.pooler.supabase.com`) |

Die CI-Jobs (`ci.yml`) brauchen keine davon: Sie laufen gegen eine frische lokale Supabase.

### Environment `production`

Nur für Läufe von `release` freigegeben.

| Name | Art | Inhalt |
| --- | --- | --- |
| `DB_PASSWORD` | Secret | Datenbank-Passwort von `foot-noted` |
| `VERCEL_TOKEN` | Secret | Vercel Access Token, läuft ab und muss rechtzeitig erneuert werden |
| `PROJECT_REF` | Variable | Project Ref von `foot-noted` |
| `DB_HOST` | Variable | Host des Session Poolers (`aws-0-eu-central-1.pooler.supabase.com`) |
| `VERCEL_ORG_ID` | Variable | ID des Vercel-Teams |
| `VERCEL_PROJECT_ID` | Variable | ID des Vercel-Projekts |
