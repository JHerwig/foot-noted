# ADR 0009: pdf.js im Child Process, Markierung über den Textlayer

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

[ADR 0001](0001-pdf-processing-and-citation-highlighting.md) legt fest, dass Zitate auf digitalen Seiten exakt markiert werden. Offen war die technische Umsetzung: womit Text extrahiert wird, wie aus einem Zitat eine Markierung wird und wie bösartige PDFs (Decompression Bombs) begrenzt werden.

## Alternativen

- **Andere Library für die Extraktion als für den Viewer.** Zwei Engines können denselben Text unterschiedlich zerlegen, dann wird ein serverseitig gefundenes Zitat im Viewer nicht wiedergefunden.
- **Koordinaten selbst berechnen und speichern.** Markierung ohne Textsuche im Client, aber eigener Code für Schriftmetriken, Transformationen und Skalierung.
- **Parsing im Prozess der Function.** Weniger Code, aber synchrones Parsing lässt sich nicht zuverlässig abbrechen, und eine Bombe trifft den Prozess, der auch andere Requests bedient.
- **Eigener Worker-Server.** Volle Kontrolle über Ressourcen, aber ein zusätzliches Deployment. Siehe [ADR 0008](0008-hosting-vercel-and-supabase.md).

## Entscheidung

- Extraktion mit pdf.js (`pdfjs-dist`), Viewer mit react-pdf, das dieselbe Engine nutzt.
- Das Parsing läuft in einer Vercel Function in einem eigenen Child Process. Der Parent beendet ihn bei Überschreitung eines Zeit- oder Speicherlimits (im Prototyp 30 s und 512 MB RSS), die Quelle endet als `failed`.
- Zitate werden normalisiert gesucht (NFKC, ohne Whitespace und Bindestriche). Ein mehrdeutiges Zitat wird nicht markiert.
- Die Markierung entsteht im Browser aus einem DOM `Range` auf dem Textlayer von pdf.js. Es werden keine Koordinaten berechnet.

## Konsequenzen

- Messungen aus dem [Prototyp](https://github.com/JHerwig/foot-noted-prototype/blob/main/ERGEBNISSE.md): 29 von 30 Zitaten korrekt markiert, keines falsch. Speicher-Bombe nach 1,2 s und Zeit-Bombe nach 30 s beendet, parallel laufende gültige Uploads kamen durch.
- Die Limits gelten pro Child Process, nicht pro Instanz. Die Zahl gleichzeitiger Parse-Vorgänge muss begrenzt werden.
- Die Speicherüberwachung liest `/proc` und funktioniert nur unter Linux. Tests dafür müssen unter Linux laufen.
- Serverseitige Validierung und Markierung im Client müssen dieselbe Normalisierung verwenden.
- Zitate über Seitengrenzen und gedrehte Seiten wurden nicht geprüft.
