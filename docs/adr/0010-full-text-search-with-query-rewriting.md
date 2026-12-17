# ADR 0010: Postgres-Volltextsuche mit Query-Rewriting

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

Zu jeder Frage müssen in jeder Quelle eines Notebooks die relevanten Stellen gefunden werden, bevor das LLM antwortet. Für Widersprüche ([ADR 0002](0002-generated-answers-with-citations.md)) müssen die Stellen aus beiden Quellen gefunden werden. Fragen sind oft umgangssprachlich oder in einer anderen Sprache als das PDF. Es gibt kein API-Budget ([ADR 0007](0007-no-subscription-usage-free-tier-provider.md)).

## Alternativen

- **Volltextsuche mit der Frage als Suchanfrage.** Kein LLM-Aufruf, fand im Prototyp aber nur bei 12 von 20 Fragen die richtigen Stellen, bei Synonymen nur bei 1 von 5.
- **Embeddings mit pgvector.** Semantische Suche, erfordert aber ein Embedding-Modell und damit in der Regel einen weiteren Anbieter samt Key, dazu Kosten oder Limits bei der Indexierung.
- **Ganze PDFs in den Kontext.** Kein Retrieval nötig, aber bei bis zu 20 Quellen mit je 300 Seiten zu groß für Kontextfenster, Kontingente und Antwortzeiten.
- **Volltextsuche mit Query-Rewriting.** Ein LLM erzeugt aus der Frage Suchbegriffe und Synonyme in der Sprache der Quelle. Kostet einen zusätzlichen LLM-Aufruf pro Frage.

## Entscheidung

Gesucht wird mit der Volltextsuche von Postgres (`tsvector` mit GIN-Index), pro Quelle. Davor erzeugt der konfigurierte LLM-Provider Suchbegriffe in den Sprachen der Quellen. Die Begriffe werden mit OR verknüpft, die Treffer mit `ts_rank` sortiert.

## Konsequenzen

- Im [Prototyp](https://github.com/JHerwig/foot-noted-prototype/blob/main/ERGEBNISSE.md) lag die richtige Stelle mit Rewriting bei 20 von 20 Fragen in den Top 10, in drei unabhängigen Läufen, bei Widersprüchen jeweils beide Stellen.
- Die Sprache muss pro Quelle erkannt und gespeichert werden, sie bestimmt die Suchkonfiguration.
- Rewriting verlängert die Antwortzeit (im Prototyp im Median 4,1 s über `claude -p`) und zählt gegen Token-Limits und Rate Limits.
- Gemessen wurde mit Claude Haiku und teils bekannten Texten. Die Evals vor der Abgabe müssen mit dem tatsächlich eingesetzten Provider und mit unbekannten Dokumenten laufen.
- Die Suche liegt hinter einem eigenen Interface. Reicht sie nicht, kann pgvector ergänzt oder eingesetzt werden.
