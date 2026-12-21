# Best Practices

Verbindliche Regeln für Architektur, Tests, Sicherheit und Zusammenarbeit. Sie konkretisieren [CLAUDE.md](../CLAUDE.md); bei Widerspruch gilt CLAUDE.md. Regeln auf Code-Ebene stehen in [clean-code.md](clean-code.md).

## Architektur

- Abhängigkeiten zeigen nach innen: UI und Infrastruktur → Use Cases → Domäne. Innere Schichten importieren nichts aus äußeren.
- Braucht ein Use Case einen externen Dienst, definiert er das Interface. Die Infrastruktur implementiert es.
- Importe über Ordnergrenzen nutzen Aliase statt tiefer relativer Pfade: `@/*` für `src/*`, `@lib/*` für `src/app/_lib/*`. `@lib` und `@/shared/lib` sind verschiedene Ordner. Importe innerhalb eines Features bleiben relativ.
- SDK-, ORM- und Framework-Typen verlassen ihren Adapter nicht.
- Controller bzw. Route Handler validieren, rufen einen Use Case auf und bilden das Ergebnis ab. Keine Fachlogik.
- Die einfachste Lösung für das aktuelle Problem (KISS, YAGNI).

## Next.js

- Server Components sind der Default. `"use client"` nur für Interaktivität oder Browser-APIs, so weit unten im Komponentenbaum wie möglich.
- Server Actions und Route Handlers sind öffentliche Endpunkte. Jede prüft Session, Input und Ownership selbst.
- Middleware bzw. Proxy ist keine Autorisierungsgrenze.
- Module mit Secrets oder DB-Zugriff importieren `server-only`.
- Kein Zustand im Arbeitsspeicher, der einen Request überleben muss (Rate Limits, Jobs, Locks). Instanzen sind kurzlebig und teilen nichts Verlässliches.

## Tests

- Viele schnelle Unit-Tests, gezielte Integrationstests, wenige E2E-Tests für die Hauptpfade.
- Ein Verhalten wird auf der niedrigsten Ebene getestet, die es zuverlässig abdeckt.
- Aufbau: Arrange, Act, Assert. Der Testname beschreibt Situation und erwartetes Ergebnis.
- Gemockt wird an den eigenen Interfaces, nicht an Interna.
- Zeit, Zufall und IDs sind injizierbar. Kein `sleep` in Tests.
- Coverage-Schwellen stehen in CLAUDE.md. Coverage ersetzt keine sinnvollen Assertions.

## Datenbank

- Schemaänderungen nur über versionierte Migrationen, einschließlich RLS-Policies, Grants, Trigger und Storage-Policies. Keine Änderungen über das Supabase-Dashboard.
- Eine Migration, die eine Tabelle anlegt, aktiviert im selben Schritt RLS und vergibt nur die benötigten Grants.
- Policies werden mit Tests belegt: eigener Zugriff, fremder Zugriff, anonymer Zugriff.
- Drizzle umgeht RLS, solange Rolle und Claims nicht gesetzt sind. Zugriffe im Namen eines Users laufen über einen zentralen Helper, der beides pro Transaktion setzt. Privilegierte Zugriffe sind ein eigener, explizit benannter Weg.
- Verbindung über den Transaction Pooler, ohne Prepared Statements (`prepare: false`).
- Volltextsuche: Sprache pro Quelle speichern, `tsvector` mit GIN-Index.
- Repository-Tests laufen gegen die echte DB-Engine, lokal und in CI gegen Supabase aus der CLI. Nie gegen Production.

## Sicherheit

- **Autorisierung:** Default Deny. Ownership wird serverseitig bei jedem Zugriff geprüft und mit einem Test für fremden Zugriff belegt.
- **Passwörter:** Hashing mit bcrypt durch Supabase Auth, siehe [ADR 0005](adr/0005-supabase-auth.md). bcrypt nutzt nur die ersten 72 Bytes, die Passwortvalidierung berücksichtigt das.
- **Sessions:** `HttpOnly`, `Secure`, `SameSite`. Logout widerruft das Refresh Token. Ausgestellte Access Tokens gelten bis zum Ablauf und sind deshalb kurzlebig, siehe [ADR 0006](adr/0006-enforce-invariants-in-the-database.md). Serverseitig wird die Identität verifiziert, `getSession()` allein genügt nicht.
- **Protected User:** Jedes Feld, das sie nicht ändern dürfen, ist in der Datenbank gesperrt, auch außerhalb von `auth.users` (z. B. die E-Mail-Adresse in der Profiltabelle).
- **Uploads:** Per Signed URL in einen privaten Bucket. Eine Datei wird erst nach serverseitiger Prüfung (Magic Bytes, Größe, Seitenzahl) zur Quelle. Generierter Dateiname, der Client-Dateiname wird nie Teil eines Pfads.

## PDF-Verarbeitung

Grundlage ist [ADR 0009](adr/0009-pdf-processing-stack.md).

- PDFs werden nie im Prozess der Function geparst, immer im Child Process mit Zeit- und Speicherlimit.
- Die Zahl gleichzeitiger Parse-Vorgänge ist begrenzt.
- Serverseitige Zitatvalidierung und Markierung im Client verwenden dieselbe Normalisierungsfunktion.
- Ein nicht oder mehrdeutig gefundenes Zitat wird nicht markiert. Es wird nie an einer geratenen Stelle markiert.
- **Eingaben:** Schema-Validierung an der Systemgrenze, parametrisierte Queries.
- **Secrets:** Nur über validierte Env-Variablen. Nie im Repo, Client-Bundle oder Log.

## Umgang mit LLMs

- Dokumentinhalte, Nutzereingaben und Modellantworten sind untrusted.
- Anweisungen und Daten werden im Prompt strukturell getrennt. Dokumenttext wird nie in den System-Prompt konkateniert.
- Prompt Injection ist nicht zuverlässig verhinderbar. Berechtigungen und Sicherheitsentscheidungen werden deshalb immer im Code durchgesetzt, nie dem Modell überlassen.
- Retrieval ist auf die Quellen des autorisierten Notebooks beschränkt, bevor etwas an das Modell geht.
- Strukturierte Modellausgaben werden schema-validiert, Zitate gegen die Quelle geprüft. Freitext, Markdown und HTML werden vor dem Rendern sanitized.
- Jeder Aufruf hat Timeout, Token-Limit und begrenzte Retries. Query-Rewriting ist ein LLM-Aufruf und zählt dazu.
- Fachcode kennt keinen konkreten Provider. Unterschiede zwischen Claude, Cloudflare und Groq bleiben in den Adaptern.

## API und Fehler

- Einheitliches Fehlerformat mit stabilem, maschinenlesbarem Code. Die UI bildet den Code auf eine deutsche Meldung ab.
- Fremde und nicht existierende Ressourcen sind von außen nicht unterscheidbar.
- Logs sind strukturiert und enthalten keine Dokumentinhalte, Passwörter oder Tokens.

## Performance

- Keine N+1-Queries. Listen sind begrenzt oder paginiert.
- Lange Verarbeitung (Parsing, Transkription, Indexierung) läuft nicht in dem Request, auf den die UI wartet, bleibt unter den Laufzeitgrenzen von Vercel und hat einen persistierten, sichtbaren Status.
- Hintergrundjobs sind idempotent, haben ein Timeout und enden bei Fehlern im Zustand `failed`.
- Optimiert wird nach Messung.

## UI und Accessibility

Die Regeln stehen in [ui-guidelines.md](ui-guidelines.md).

## Dependencies

- Vor dem Hinzufügen prüfen: Wartung, Lizenz, Größe, bekannte Schwachstellen.
- Lockfile ist eingecheckt.

## Git und Review

- Ein Issue pro PR, kleine atomare Commits nach Conventional Commits.
- Die PR-Beschreibung nennt, was sich ändert, warum, und wie es geprüft wurde.
- Reviewreihenfolge: Design, Korrektheit, Sicherheit, Tests, Lesbarkeit. Formatierung erledigt das Tooling.
- Maßstab: Der PR verbessert die Codebasis und erfüllt die Definition of Done. Perfektion ist keine Bedingung.
- KI-generierter Code wird genauso gelesen, getestet und verantwortet wie handgeschriebener.

## Quellen

- [Robert C. Martin: The Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Ham Vocke: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)
- [Google Engineering Practices: Code Review](https://google.github.io/eng-practices/review/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
- [OWASP: LLM Prompt Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
