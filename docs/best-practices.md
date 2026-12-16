# Best Practices

Verbindliche Regeln für Architektur, Tests, Sicherheit und Zusammenarbeit. Sie konkretisieren [CLAUDE.md](../CLAUDE.md); bei Widerspruch gilt CLAUDE.md. Regeln auf Code-Ebene stehen in [clean-code.md](clean-code.md).

## Architektur

- Abhängigkeiten zeigen nach innen: UI und Infrastruktur → Use Cases → Domäne. Innere Schichten importieren nichts aus äußeren.
- Braucht ein Use Case einen externen Dienst, definiert er das Interface. Die Infrastruktur implementiert es.
- SDK-, ORM- und Framework-Typen verlassen ihren Adapter nicht.
- Controller bzw. Route Handler validieren, rufen einen Use Case auf und bilden das Ergebnis ab. Keine Fachlogik.
- Die einfachste Lösung für das aktuelle Problem (KISS, YAGNI).

## Tests

- Viele schnelle Unit-Tests, gezielte Integrationstests, wenige E2E-Tests für die Hauptpfade.
- Ein Verhalten wird auf der niedrigsten Ebene getestet, die es zuverlässig abdeckt.
- Aufbau: Arrange, Act, Assert. Der Testname beschreibt Situation und erwartetes Ergebnis.
- Gemockt wird an den eigenen Interfaces, nicht an Interna.
- Zeit, Zufall und IDs sind injizierbar. Kein `sleep` in Tests.
- Coverage-Schwellen stehen in CLAUDE.md. Coverage ersetzt keine sinnvollen Assertions.

## Datenbank

- Schemaänderungen nur über versionierte Migrationen.
- Repository-Tests laufen gegen die echte DB-Engine.

## Sicherheit

- **Autorisierung:** Default Deny. Ownership wird serverseitig bei jedem Zugriff geprüft und mit einem Test für fremden Zugriff belegt.
- **Passwörter:** Argon2id. bcrypt nur, falls der Stack nichts anderes erlaubt.
- **Sessions:** `HttpOnly`, `Secure`, `SameSite`. Neue Session-ID nach dem Login, Invalidierung beim Logout, begrenzte Laufzeit.
- **Uploads:** Typ per Magic Bytes, Limits für Größe und Seitenzahl, generierter Dateiname, Ablage außerhalb des Web-Roots. Der Client-Dateiname wird nie Teil eines Pfads.
- **Eingaben:** Schema-Validierung an der Systemgrenze, parametrisierte Queries.
- **Secrets:** Nur über validierte Env-Variablen. Nie im Repo, Client-Bundle oder Log.

## Umgang mit LLMs

- Dokumentinhalte, Nutzereingaben und Modellantworten sind untrusted.
- Anweisungen und Daten werden im Prompt strukturell getrennt. Dokumenttext wird nie in den System-Prompt konkateniert.
- Prompt Injection ist nicht zuverlässig verhinderbar. Berechtigungen und Sicherheitsentscheidungen werden deshalb immer im Code durchgesetzt, nie dem Modell überlassen.
- Retrieval ist auf die Quellen des autorisierten Notebooks beschränkt, bevor etwas an das Modell geht.
- Strukturierte Modellausgaben werden schema-validiert, Zitate gegen die Quelle geprüft. Freitext, Markdown und HTML werden vor dem Rendern sanitized.
- Jeder Aufruf hat Timeout, Token-Limit und begrenzte Retries.

## API und Fehler

- Einheitliches Fehlerformat mit stabilem, maschinenlesbarem Code. Die UI bildet den Code auf eine deutsche Meldung ab.
- Fremde und nicht existierende Ressourcen sind von außen nicht unterscheidbar.
- Logs sind strukturiert und enthalten keine Dokumentinhalte, Passwörter oder Tokens.

## Performance

- Keine N+1-Queries. Listen sind begrenzt oder paginiert.
- Lange Verarbeitung (Parsing, Transkription, Indexierung) blockiert keinen Request und hat einen sichtbaren Status.
- Hintergrundjobs sind idempotent, haben ein Timeout und enden bei Fehlern im Zustand `failed`.
- Optimiert wird nach Messung.

## UI und Accessibility

- Mobile-first ab 360 px, WCAG 2.1 AA.
- Native Elemente vor nachgebauten (`button` statt klickbarem `div`). Formularfelder haben ein Label.
- Loading-, Empty- und Error-State gehören zur ersten Version einer Ansicht.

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
