# Lokale Datenbank

Lokal läuft Supabase über die Supabase CLI in Docker ([ADR 0012](adr/0012-environments.md)). Voraussetzung ist eine laufende Docker-kompatible Runtime.

| Befehl | Wirkung |
| --- | --- |
| `pnpm db:start` | Startet die lokale Supabase (beim ersten Mal werden Images geladen) |
| `pnpm db:status` | Zeigt URL, Keys und Connection String für `.env.local` |
| `pnpm db:reset` | Setzt die Datenbank auf den Stand aus `supabase/migrations` und `supabase/seed.sql` zurück |
| `pnpm db:stop` | Stoppt die Container |

## Platzhalter-User (bis M2)

Jede Anmeldung läuft bis M2 als ein geseedeter Platzhalter-User, dessen Zugangsdaten aus `PLACEHOLDER_USER_EMAIL` und `PLACEHOLDER_USER_PASSWORD` kommen. `pnpm db:seed` legt ihn an oder setzt sein Passwort zurück. `pnpm db:reset` ruft es automatisch auf, weil ein Reset alle User löscht. Mit `.env.local` läuft der Seed gegen die dort konfigurierte Datenbank, also auch gegen die Preview-Datenbank, wenn `SUPABASE_URL` darauf zeigt.

## Neue Migration

1. `pnpm db:new <name_in_snake_case>` legt `supabase/migrations/<timestamp>_<name>.sql` an.
2. SQL schreiben. Eine Migration, die eine Tabelle anlegt, aktiviert im selben Schritt RLS und vergibt nur die benötigten Grants.
3. `pnpm db:reset` spielt alle Migrationen auf eine leere Datenbank und zeigt, ob sie von Grund auf laufen.
4. Migration zusammen mit dem Code committen, der sie braucht.

Eine Migration, die schon auf `main` oder in einer Cloud-Datenbank ist, wird nicht mehr geändert. Korrekturen sind eine neue Migration. Am Dashboard wird nichts von Hand geändert.
