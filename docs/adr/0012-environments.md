# ADR 0012: Environments und geschützte Previews bis M7

- **Status:** Accepted, Production-Teil superseded by [0021](0021-production-deploys-from-the-release-branch.md)
- **Datum:** 2026-12-17

## Kontext

foot-noted läuft auf Vercel und Supabase ([ADR 0008](0008-hosting-vercel-and-supabase.md)). Es muss feststehen, gegen welche Datenbank lokal, in CI, in Previews und in Production gearbeitet wird. Außerdem gibt es vor M7 keinen Tokenschutz, das Deployment darf bis dahin nicht öffentlich nutzbar sein. Vercel veröffentlicht Production standardmäßig.

## Alternativen

- **Ein Cloud-Projekt für Preview und Production.** Einfach, aber eine Migration aus einem PR kann Production zerstören.
- **Supabase Branching.** Eigene Datenbank pro PR, erfordert den Pro Plan und kostet pro Branch und Stunde.
- **Supabase CLI lokal und in CI, je ein Cloud-Projekt für Preview und Production.** Saubere Trennung ohne Kosten, passt in die zwei aktiven Projekte des Free Plans.

## Entscheidung

| Umgebung | App | Datenbank | Ab |
|---|---|---|---|
| Lokal | `next dev` | Supabase CLI in Docker | M0 |
| CI | GitHub Actions | Supabase CLI, pro Lauf frisch | M0 |
| Preview | Vercel Preview | Supabase-Projekt `foot-noted-preview` | M0 |
| Production | Vercel Production | Supabase-Projekt `foot-noted` | M7 |

Bis einschließlich der Fertigstellung des Tokenschutzes in M7 gibt es nur Preview-Deployments mit aktivierter Deployment Protection. Automatische Production-Deployments von `main` sind bis dahin abgeschaltet.

## Konsequenzen

- Jede Umgebung hat eigene Env-Variablen und Keys. Secrets von Production existieren in keiner anderen Umgebung.
- Schema und Policies entstehen ausschließlich aus den versionierten Migrationen, sonst laufen die Umgebungen auseinander.
- Alle Previews teilen sich eine Datenbank. Migrationen aus parallelen PRs können kollidieren.
- Lokale Entwicklung setzt eine Docker-kompatible Runtime voraus. Das gehört ins README.
- Das erste Deployment eines neuen Vercel-Projekts wird automatisch Production. Beim Anlegen in M0 ist explizit als Preview zu deployen.
- Free-Projekte werden nach einer Woche Inaktivität pausiert. Vor der Abgabe ist zu klären, wie Production erreichbar bleibt.
