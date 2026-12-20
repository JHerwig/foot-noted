# ADR 0015: Tests nutzen immer die lokale Datenbank

- **Status:** Accepted
- **Datum:** 2026-12-20

## Kontext

Ergänzt [ADR 0012](0012-environments.md). Lokale Entwicklung soll auch gegen ein Cloud-Projekt möglich sein, dafür zeigt `.env.local` auf die Cloud. Die Integrationstests luden dieselbe Datei und liefen dann gegen das Cloud-Projekt, wo sie Konten und Daten anlegen und löschen (#243). E2E brach dagegen ab (#215).

## Alternativen

- **Nur abbrechen, wenn die URL entfernt ist.** Sicher, aber wer gegen die Cloud entwickelt, müsste für jeden Testlauf `.env.local` umschreiben.
- **Zweite Datei `.env.test.local`.** Keys von Hand pflegen, eine falsche Datei bleibt möglich.
- **Die Testbefehle holen die Werte selbst aus `supabase status`.** Nichts zu pflegen, der Lauf braucht Docker.

## Entscheidung

`pnpm test`, `test:integration`, `test:coverage` und `test:e2e` laufen über `scripts/with-local-database.mjs`. Außerhalb der CI startet es die lokale Supabase bei Bedarf, setzt `SUPABASE_URL`, Keys und `DATABASE_URL` für den Testprozess, legt das E2E-Konto an und stoppt nur, was es selbst gestartet hat. Zusätzlich verweigern Integrationstests und E2E jede Datenbank, die nicht lokal ist. In CI ändert sich nichts.

## Konsequenzen

- `.env.local` darf für `pnpm dev` auf die Cloud zeigen.
- `pnpm test` braucht Docker, auch wenn nur Unit-Tests interessieren; dafür gibt es `pnpm test:unit` und `test:components`.
- Direkte Aufrufe von `vitest` oder `playwright` bekommen keine lokalen Werte, die Sperre bleibt ihr Schutz.
- Laufen zwei Testläufe gleichzeitig, kann der, der Supabase gestartet hat, sie unter dem anderen stoppen.
