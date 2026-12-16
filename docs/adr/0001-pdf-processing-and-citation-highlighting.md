# ADR 0001: PDF-Verarbeitung und Hervorhebung von Zitaten

- **Status:** Accepted
- **Datum:** 2026-12-16

## Kontext

User laden PDFs hoch, stellen Fragen dazu und springen von einem Zitat zur zitierten Stelle, die visuell hervorgehoben wird.

Digitale PDFs enthalten eine Textebene, inklusive der Position des Texts auf der Seite. Gescannte PDFs enthalten nur Bilder. Vision-Modelle können einen Scan meist gut transkribieren, liefern für den erkannten Text aber keine oder unzuverlässige Positionen.

## Entscheidung

Die Textextraktion wird pro Seite entschieden:

- **Seiten mit Textebene** werden direkt extrahiert. Ein Zitat springt zur Stelle und markiert den exakten Text.
- **Seiten ohne Textebene** werden vom konfigurierten KI-Provider transkribiert, falls er Bild- oder PDF-Input unterstützt. Ein Zitat springt zur Seite, markiert die Seite und zeigt den zitierten Text daneben.

Ist kein Provider mit dieser Fähigkeit konfiguriert:

- Ein vollständig gescanntes PDF wird abgelehnt, mit der Meldung, dass Texterkennung in dieser Installation nicht aktiviert ist.
- Ein gemischtes PDF wird mit seinen lesbaren Seiten angenommen. Dem User wird angezeigt, welche Seiten fehlen.

## Alternativen

- **Alle gescannten PDFs ablehnen.** Geringster Aufwand, aber Scans sollen funktionieren.
- **OCR mit Koordinaten** (z. B. Tesseract, Azure Document Intelligence). Ermöglicht exakte Hervorhebung auf Scans, bringt aber eine weitere Dependency oder einen weiteren Dienst und erhebliche Komplexität.
- **Providerabhängige Hervorhebung** (exakt, falls der Provider Koordinaten liefert, sonst auf Seitenebene). Bestmögliches Ergebnis pro Provider, aber zwei Codepfade zu bauen und zu testen.

## Konsequenzen

- Scan-Support funktioniert mit jedem Vision-fähigen Modell und braucht keinen eigenen OCR-Dienst.
- Die Genauigkeit der Hervorhebung unterscheidet sich zwischen digitalen und gescannten Seiten. Es wird nie eine Markierung an einer geratenen Position gezeichnet.
- Die Provider-Abstraktion muss offenlegen, ob Bild- oder PDF-Input unterstützt wird.
- Extrahierter Text muss Seitenzahl und Herkunft (Textebene oder Transkription) behalten. Text aus der Textebene muss zusätzlich seine Position behalten.
- Das Transkribieren von Scans verursacht Providerkosten und längere Verarbeitungszeiten, und Transkriptionsfehler können in Zitaten landen.
