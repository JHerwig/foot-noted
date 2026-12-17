# Projektstruktur

Code wird nach Feature gruppiert und darin nach Schicht. Ordner entstehen erst mit ihrer ersten Datei.

```text
src/
├── app/                    Next.js App Router: Routen, Layouts, Route Handler (Delivery)
├── features/
│   └── <feature>/          auth, notebooks, sources, chat
│       ├── domain/         Fachliche Typen und Regeln, ohne Framework, DB und SDKs
│       ├── application/    Use Cases und die Interfaces (Ports), die sie brauchen
│       ├── infrastructure/ Adapter: Supabase, Drizzle, LLM-SDKs, PDF
│       ├── ui/             React-Komponenten und Hooks des Features
│       └── index.ts        Öffentliche Schnittstelle für andere Features
└── shared/                 Code ohne Feature, importiert nie aus Features
    ├── ui/                 Basiskomponenten (shadcn/ui)
    ├── lib/                Technische Helfer
    └── config/             Typisierte Konfiguration
```

- Abhängigkeiten zeigen nach innen: `app`, `ui` und `infrastructure` → `application` → `domain`.
- Importe laufen über den Alias `@/`, der auf `src/` zeigt.
- shadcn/ui legt Komponenten über die Aliase in `components.json` unter `src/shared/ui/` ab.
