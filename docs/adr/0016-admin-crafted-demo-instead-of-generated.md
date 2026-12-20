# ADR 0016: Vom Admin gebautes Demo-Notebook statt hard-coded Demo

- **Status:** Accepted
- **Datum:** 2026-12-20

## Kontext

Bisher war vorgesehen, dass „Demo Notebook anlegen“ ein neues Notebook anlegt, dessen Quellen und Verlauf im Code stehen (#92).

## Alternativen

- **Demo-Notebook durch Code erzeugen (bisher).** Verworfen aus den unter „Entscheidung“ genannten Gründen.
- **Mehrere Demo-Notebooks, aus denen User eines auswählen.** Verworfen, weil es den Funktionsumfang sprengt.

## Entscheidung

Admins teilen sich ein Demo-Notebook. Jeder Admin kann es umbenennen, Quellen hinzufügen und löschen und Fragen stellen. User können das Demo-Notebook kopieren und erhalten eine vollständige Kopie (Quellen und Verlauf).

Gründe:

- Der Inhalt ist ohne Codeänderung pflegbar: Ein Admin ändert Quellen, Fragen und Antworten in der App.
- Es entfällt Code, der nur für die Demo existiert (PDF-Erzeugung, feste Texte, künstlicher Verlauf).
- Ein Admin wählt sinnvolle Quellen, die jeder versteht, statt erzeugter Texte.

## Konsequenzen

- Ohne Admin kein Demo-Inhalt: Das Demo-Notebook entsteht erst, wenn ein Admin es anlegt und füllt. Bis dahin gibt es nichts zu kopieren.
- Die alte Lösung entfällt: PDF-Erzeugung, feste Demo-Texte und künstlicher Verlauf werden nicht übernommen.
- Die Qualität des Demos hängt vom Admin ab.
