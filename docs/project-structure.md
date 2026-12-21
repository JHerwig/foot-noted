# Projektstruktur

Code wird nach Feature gruppiert und darin nach Schicht. Ordner entstehen erst mit ihrer ersten Datei. Nicht jedes Feature hat alle Schichten.

```text
src/
├── app/                    Next.js App Router: Routen, Layouts, Route Handler (Delivery)
├── features/
│   └── <feature>/          auth, notebooks, sources, chat, keys, access, admin, about
│       ├── domain/         Fachliche Typen und Regeln, ohne Framework, DB und SDKs
│       ├── application/    Use Cases und die Interfaces (Ports), die sie brauchen
│       ├── infrastructure/ Adapter: Supabase, Drizzle, LLM-SDKs, PDF
│       ├── ui/             React-Komponenten und Hooks des Features
│       └── index.ts        Öffentliche Schnittstelle für andere Features
└── shared/                 Code ohne Feature, importiert nie aus Features
    ├── ui/                 Basiskomponenten (shadcn/ui)
    ├── lib/                Technische Helfer
    ├── config/             Typisierte Konfiguration (Env, Routen)
    ├── db/                 Datenbankzugriff
    ├── layout/             App-Shell, Navigation und „Mehr“-Sheet
    ├── theme/              Dark/Light-Umschaltung
    ├── quote/              Gemeinsame Zitatlogik
    ├── viewer/             Anbindung des PDF-Viewers
    └── health/             Health-Check
```

Außerhalb von `src/` liegen `supabase/` (Konfiguration und Migrationen), `scripts/` (Seeding, Testläufe gegen die lokale Datenbank, Daten für die Seite „Über foot-noted“), `e2e/` (Playwright) und `docs/`. `src/test-support/` enthält Helfer für Tests (Fake-LLM, Test-PDFs, Session).

- Abhängigkeiten zeigen nach innen: `app`, `ui` und `infrastructure` → `application` → `domain`.
- Importe laufen über den Alias `@/`, der auf `src/` zeigt.
- shadcn/ui legt Komponenten über die Aliase in `components.json` unter `src/shared/ui/` ab.
