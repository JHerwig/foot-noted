# Lokale Datenbank

Lokal läuft Supabase über die Supabase CLI in Docker ([ADR 0012](adr/0012-environments.md)). Voraussetzung ist eine laufende Docker-kompatible Runtime.

| Befehl | Wirkung |
| --- | --- |
| `pnpm db:start` | Startet die lokale Supabase (beim ersten Mal werden Images geladen) |
| `pnpm db:status` | Zeigt URL, Keys und Connection String für `.env.local` |
| `pnpm db:reset` | Setzt die lokale Datenbank auf den Stand aus `supabase/migrations` zurück und ruft danach `pnpm db:seed` auf. Reset und Seeding treffen immer dieselbe, lokale Datenbank, auch wenn `.env.local` auf die Cloud zeigt |
| `pnpm db:stop` | Stoppt die Container |

## Seed-Konten

`pnpm db:seed` legt den Admin aus `ADMIN_USERNAME` und `ADMIN_PASSWORD` an oder setzt sein Passwort zurück. `pnpm db:reset` ruft es automatisch auf, weil ein Reset alle User löscht. `pnpm db:seed:e2e` legt das Konto `e2e` mit öffentlichen Zugangsdaten an, mit dem sich die E2E-Suite und der Integrationstest des Session-Gateways anmelden. Beide Seed-Befehle schreiben nie in eine entfernte Datenbank: Sie nehmen URL und Keys der laufenden lokalen Supabase und brechen ab, wenn sie nicht läuft (`pnpm db:start`). Die Testbefehle rufen es selbst auf und nutzen immer die lokale Supabase ([ADR 0015](adr/0015-tests-always-use-the-local-database.md)). Konten in der Cloud entstehen nicht per Seed.

## Neue Migration

1. `pnpm db:new <name_in_snake_case>` legt `supabase/migrations/<timestamp>_<name>.sql` an.
2. SQL schreiben. Eine Migration, die eine Tabelle anlegt, aktiviert im selben Schritt RLS und vergibt nur die benötigten Grants.
3. `pnpm db:reset` spielt alle Migrationen auf eine leere Datenbank und zeigt, ob sie von Grund auf laufen.
4. Migration zusammen mit dem Code committen, der sie braucht.

Eine Migration, die schon auf `main` oder in einer Cloud-Datenbank ist, wird nicht mehr geändert. Korrekturen sind eine neue Migration. Am Dashboard wird nichts von Hand geändert.
