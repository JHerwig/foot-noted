# ADR 0002: Generierte Antworten mit Zitaten und sichtbaren Widersprüchen

- **Status:** Accepted
- **Datum:** 2026-12-16

## Kontext

User stellen Fragen zu den PDFs in einem Notebook. Die Aufgabenstellung verlangt „eine Antwort mit Zitaten“ und den Sprung von einem Zitat zur Stelle in der Quelle. Generierter Text kann Behauptungen enthalten, die keine Quelle belegt, und er neigt dazu, widersprüchliche Quellen zu einer Aussage zu verschmelzen.

## Alternativen

- **Trefferliste ohne generierte Antwort.** Jede angezeigte Aussage wäre wörtlicher Quellentext, erfüllt aber die Anforderung einer Antwort nicht eindeutig.
- **Eine generierte Antwort mit Inline-Zitaten**, wie in NotebookLM. Am nächsten am Original, aber Widersprüche werden leicht übersehen, wenn sie in einen Text eingearbeitet sind.
- **Eine generierte Antwort über einer flachen Trefferliste.** Erfüllt die Aufgabe, aber die Antwort muss Aussagen auswählen oder vermischen, wenn die Quellen sich uneinig sind.

## Entscheidung

Eine Frage erzeugt eine generierte Antwort. Darunter werden alle Quellen aufgeführt, die die Antwort belegen, jeweils mit der zitierten Stelle.

Widersprechen sich die Quellen, folgt darunter mit einer Warnung die widersprüchliche Antwort, wiederum mit allen ihren Quellen und zitierten Stellen. Keine Antwort wird als richtig markiert, auch nicht die von der Mehrheit gestützte.

- Angezeigt werden nur Zitate, die serverseitig gegen die Quelle validiert wurden. Eine Antwort ohne validiertes Zitat wird nicht angezeigt.
- Ergebnisse erscheinen, sobald sie vollständig und validiert sind. Sie werden nicht gestreamt.
- Folgefragen nutzen den Verlauf als Kontext, und die verstandene Frage wird angezeigt.

## Konsequenzen

- Die Anforderung einer Antwort mit Zitaten ist erfüllt.
- Widersprüche bleiben sichtbar, statt in einer Antwort zu verschwimmen.
- Der Modelloutput muss strukturiert sein: eine Liste von Antworten, jede mit ihren eigenen Zitaten.
- Die Validierung beweist, dass ein Zitat in der Quelle existiert. Sie beweist nicht, dass die Antwort das Zitat korrekt auslegt, deshalb müssen User die Stelle mit einem Klick prüfen können.
