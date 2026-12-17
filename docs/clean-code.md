# Clean Code

Verbindliche Regeln auf Code-Ebene. Sie konkretisieren [CLAUDE.md](../CLAUDE.md); bei Widerspruch gilt CLAUDE.md. Regeln für Architektur, Tests, Sicherheit und Zusammenarbeit stehen in [best-practices.md](best-practices.md).

## Benennung

- Namen nennen die Absicht: `citedPageNumber` statt `n` oder `data`.
- Ein Begriff pro Konzept im ganzen Projekt. Heißt es `source`, heißt es nirgends `document` oder `file`, solange dasselbe gemeint ist.
- Funktionen beginnen mit einem Verb (`extractPages`), Booleans lesen sich als Aussage (`isScanned`, `hasTextLayer`).
- Keine Abkürzungen außer etablierten (`id`, `url`, `pdf`).
- Einheiten gehören in den Namen, wenn der Typ sie nicht trägt: `timeoutMs`, `maxSizeBytes`.

## Funktionen

- Eine Aufgabe und eine Abstraktionsebene pro Funktion. Richtwert ≤ 40 Zeilen.
- Höchstens drei Positionsparameter, darüber ein benanntes Objekt.
- Keine Boolean-Flags, die zwischen zwei Verhalten umschalten. Stattdessen zwei Funktionen.
- Guard Clauses und frühe Returns statt Verschachtelung. Mehr als drei Ebenen sind ein Anlass zum Aufteilen.
- Abfragen haben keine Seiteneffekte. Commands, die Zustand verändern, dürfen ihr Ergebnis zurückgeben.
- Eingaben werden nicht mutiert.

## Module und Klassen

- Ein Grund zur Änderung pro Modul. Richtwert ≤ 300 Zeilen pro Datei.
- Kleine öffentliche Schnittstelle, Details bleiben privat.
- Komposition vor Vererbung.
- Abhängigkeiten werden übergeben, nicht im Modul erzeugt oder global geholt.
- Fachcode liegt bei seinem Feature. Andere Features importieren ihn über dessen öffentliche Schnittstelle. Code, der keinem Feature gehört, liegt einmal zentral unter `shared/`, technische Utils nach Thema aufgeteilt (`shared/utils/dates`). `shared/` importiert nie aus Features.

## Typen und Daten

- Kein `any` bzw. Äquivalent. Unbekannte Daten werden an der Systemgrenze validiert und danach typisiert weitergegeben.
- Ungültige Zustände sollen nicht darstellbar sein: Union statt mehrerer unabhängiger Booleans (`processing | ready | failed`).
- Unveränderlich als Default.
- Fachlich verschiedene IDs (`NotebookId`, `SourceId`) sind typseitig unterscheidbar, soweit die Sprache das erlaubt.

## TypeScript und React

- `strict` und `noUncheckedIndexedAccess` sind aktiv.
- Typen für validierte Daten werden aus dem Zod-Schema abgeleitet (`z.infer`), nicht zusätzlich von Hand geschrieben.
- Komponenten rendern. Fachlogik liegt in Use Cases, wiederverwendete UI-Logik in Hooks.
- Abgeleitete Werte werden beim Rendern berechnet. `useEffect` nur zur Synchronisierung mit etwas außerhalb von React.
- Dateinamen in `kebab-case`, Komponenten in `PascalCase`, Hooks beginnen mit `use`.

## Kontrollfluss und Fehler

- Erwartbare Fehler sind Teil der Signatur oder ein eigener Fehlertyp. Exceptions für Unerwartetes.
- Kein leeres `catch`. Fehler werden behandelt oder mit Kontext und Ursache weitergereicht.
- `null` nicht als Fehlersignal. Leere Ergebnisse sind leere Collections.
- Asynchrone Aufrufe werden abgewartet oder bewusst behandelt. Externe Aufrufe haben ein Timeout.

## Kommentare

- Kommentare erklären das Warum: Trade-off, Randfall, externe Einschränkung.
- Braucht Code einen Kommentar, um verständlich zu sein, wird zuerst der Code verbessert.
- Kein auskommentierter Code. `TODO` nur mit Issue-Nummer.

## Code Smells

Diese Muster werden im Code des PRs vor dem Merge beseitigt oder im PR begründet. Funde im übrigen Code werden ein Issue.

| Smell | Übliche Lösung |
| --- | --- |
| Lange Funktion, große Datei | Extrahieren |
| Duplizierte Logik mit gleichem Änderungsgrund (2. Vorkommen) | Gemeinsame Funktion oder Komponente |
| Lange Parameterliste | Parameterobjekt |
| Magic Number oder String | Benannte Konstante oder Konfiguration |
| Primitive Obsession | Fachlicher Typ |
| Feature Envy | Logik zu den Daten verschieben |
| Toter Code | Löschen |
| Speculative Generality | Abstraktion entfernen, bis sie gebraucht wird |

## Refactoring

- Refactoring ändert kein Verhalten und steht in einem eigenen Commit, getrennt von Features und Fixes.
- Refactoring passiert bei grünen Tests. Fehlen Tests, werden sie zuerst geschrieben.

## Quellen

- [clean-code-typescript](https://github.com/labs42io/clean-code-typescript) (nach Robert C. Martin, *Clean Code*)
- [clean-code-javascript](https://github.com/ryanmcdermott/clean-code-javascript)
- [Refactoring Guru: Code Smells](https://refactoring.guru/refactoring/smells)
- [Google Engineering Practices: What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
