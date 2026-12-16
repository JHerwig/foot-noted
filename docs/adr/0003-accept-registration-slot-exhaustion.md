# ADR 0003: Akzeptieren, dass Bots die Registrierungsplätze belegen können

- **Status:** Accepted
- **Datum:** 2026-12-16

## Kontext

Die Registrierung auf dem Deployment ist öffentlich. Um Speicher und Missbrauch zu begrenzen, ist die Zahl der Accounts gedeckelt. Ein kleines Limit kann von Bots oder Fremden aufgebraucht werden, was Personen aussperrt, die die Registrierung legitim ausprobieren wollen.

## Alternativen

- **Nur selbst registrierte Accounts zählen.** Admin und geseedete User würden keine Plätze belegen, das Limit könnte aber trotzdem ausgeschöpft werden.
- **Bot-Schutz** wie CAPTCHA oder Einladungscode. Reduziert das Risiko, bringt aber eine Dependency oder Reibung für Reviewer.
- **Kein Limit.** Niemand wird ausgesperrt, aber der Speicherverbrauch ist unbegrenzt.

## Entscheidung

Die Gesamtzahl der Accounts, inklusive Admin und Testuser, ist auf 10 begrenzt. Das Limit ist per `.env` konfigurierbar. Über Rate Limiting auf die Registrierung hinaus wird kein weiterer Bot-Schutz gebaut.

## Konsequenzen

- Bots oder Fremde können alle freien Plätze belegen und neue Registrierungen blockieren. Dieses Risiko wird toleriert, weil das Deployment nur der Präsentation des Projekts dient.
- Bestehende Accounts, inklusive Testuser, funktionieren weiter, wenn das Limit erreicht ist.
- Der Betreiber kann das Limit ohne Codeänderung erhöhen.
- Der Admin kann User in der Userübersicht löschen, was deren Plätze freigibt. Admin-Accounts und protected User können nicht gelöscht werden.
- Ein geplanter täglicher Reset der Accounts ist eine mögliche Gegenmaßnahme. Darüber wird nach der Wahl des Techstacks entschieden.
- Diese Entscheidung muss neu bewertet werden, bevor die Anwendung für mehr als eine Präsentation genutzt wird.
