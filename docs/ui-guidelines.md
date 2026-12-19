# UI-Guidelines

Verpflichtende Regeln für jede Oberfläche in diesem Projekt. Sie konkretisieren [CLAUDE.md](../CLAUDE.md); bei Widerspruch gilt CLAUDE.md. Hier stehen die allgemeinen Regeln, die konkreten Screens, Maße und Farben stehen in [design.md](design.md).

Abweichungen nur nach Rücksprache.

## Mobile-first und Responsive

- Basis-Styles gelten für den kleinsten Screen, größere Layouts kommen über `min-width`-Queries dazu.
- Breakpoints richten sich nach dem Inhalt (dort, wo das Layout bricht), nicht nach Gerätemodellen.
- Media Queries für das Seitenlayout, Container Queries für Komponenten, die sich nach ihrem verfügbaren Platz richten.
- Relative Einheiten (`rem`, `%`, `fr`, `clamp()`) vor festen Pixelbreiten.
- Kein horizontales Scrollen der Seite, auch nicht bei 320 CSS-px bzw. 400 % Zoom. Breite Inhalte scrollen in ihrem eigenen Container.
- Jede Card definiert Mindestbreite, Maximalbreite und Flex-Verhalten (wachsen, schrumpfen, umbrechen).
- Funktionen fehlen auf Mobil nicht. Sie dürfen anders dargestellt werden (Bottom Sheet, Vollbild).
- Häufige Aktionen liegen auf Mobil in Daumenreichweite am unteren Rand.

## Theme

- Beim ersten Öffnen gilt die Systemeinstellung (`prefers-color-scheme`). Eine manuelle Wahl überschreibt sie und bleibt gespeichert.
- `color-scheme` ist gesetzt, damit auch native Elemente passen. Kein Aufblitzen des falschen Themes beim Laden.
- Farben ausschließlich über Design Tokens. Jedes Token hat einen Wert für Light und Dark.

## Umsetzung

- Styling mit Tailwind CSS v4. Die Tokens aus [design.md](design.md) sind einmal als Theme-Variablen definiert. Keine Hex-Werte und keine Arbitrary Values für Farben in Komponenten.
- Basiskomponenten kommen aus shadcn/ui und werden an die Tokens angepasst. Eine eigene Basiskomponente nur, wenn shadcn/ui keine passende hat.

## Interaktive Elemente

- Gleiche Funktion, gleiches Aussehen, in der ganzen App. Buttons, Links, Eingaben und Icon-Buttons kommen aus gemeinsamen Komponenten.
- Jedes interaktive Element hat einheitliche Zustände: Default, Hover, Fokus, Aktiv/Gedrückt, Ausgewählt, Disabled und, wo nötig, Loading.
- Der Fokus ist immer sichtbar (`:focus-visible`).
- Was klickbar ist, sieht klickbar aus. Was nicht klickbar ist, bekommt kein Hover-Verhalten.
- Touch-Ziele sind mindestens 44 × 44 px (WCAG 2.2 verlangt auf AA mindestens 24 × 24).
- Hover ist nie der einzige Weg zu einer Information oder Funktion.

## Eingabefelder

- Jedes Textfeld mit Anforderungen (Länge, erlaubte Zeichen, Format, optional oder Pflicht) hat einen Info-Button innerhalb des Feldes: rechts, bei mehrzeiligen Feldern rechts oben.
- Der Info-Button zeigt die Anforderungen als Tooltip bei Hover, Fokus sowie Klick und Tap. Anders als bei anderen Tooltips braucht es auf Touch keinen Longpress. Er hat ein Touch-Ziel von mindestens 44 × 44 px und einen zugänglichen Namen (`aria-label`).
- Die Anforderungen stehen zusätzlich als für Screenreader lesbarer Text am Feld (`aria-describedby`), damit sie auch ohne den Button zu erreichen sind.
- Unter dem Feld steht nur eine Warnung oder Fehlermeldung, in aller Kürze und ohne Fachbegriffe. Dauerhafte Hinweistexte unter dem Feld gibt es nicht, sie gehören in den Tooltip.

## Icons und Tooltips

- Icons mit Tooltip statt ausgeschriebener Beschriftung, wo das Icon eindeutig ist.
- Text bleibt in der Hauptnavigation und in Menüs auf Desktop (Icon plus Label), bei der Primäraktion einer Ansicht, in Bestätigungsdialogen und überall, wo es kein etabliertes Icon gibt.
- Jeder Icon-Button hat einen zugänglichen Namen (`aria-label`), der dem Tooltip entspricht.
- Tooltips erscheinen bei Hover und Fokus, auf Touch per Longpress. Sie sind per `Esc` schließbar, bleiben stehen, wenn der Zeiger darauf wandert, und verschwinden nicht von selbst (WCAG 1.4.13).
- Deaktivierte Elemente mit Erklärung bleiben fokussierbar (`aria-disabled` statt `disabled`), sonst ist ihr Tooltip nicht erreichbar.
- Ein Icon-Set für die ganze App. Gleiches Icon, gleiche Bedeutung.

## Destruktive Aktionen

Destruktive Aktionen sind immer rot (Token `danger`) und tragen eines von zwei Icons:

| Aktion | Bedeutung | Icon | Beispiel |
| --- | --- | --- | --- |
| **Entfernen** | Löst nur eine Zuweisung, Daten bleiben erhalten | `X` | Key-Freigabe entziehen |
| **Löschen** | Entfernt Daten unwiederbringlich | Mülleimer | Notebook löschen, Verlauf leeren |

- Die Wörter „Entfernen“ und „Löschen“ werden auch in Texten nur in dieser Bedeutung verwendet.
- Löschen verlangt immer eine Bestätigung, die nennt, was verloren geht.
- Rot und diese beiden Icons sind für destruktive Aktionen reserviert. Abbrechen, Schließen eines Dialogs oder Abmelden sind nicht destruktiv.
- Farbe ist nie das einzige Signal.

## Tabellen

Sofern nicht ausdrücklich anders gefordert:

- Sortierbar über die Spaltenköpfe, mit sichtbarer Richtung und `aria-sort`
- Filterbar
- Unter der Tabelle steht die Gesamtanzahl („42 Einträge“), bei aktivem Filter die gefilterte Anzahl („7 von 42 Einträgen“)
- Ab 25 Einträgen paginiert. Sortierung und Filter wirken auf alle Einträge, nicht nur auf die aktuelle Seite.
- Semantisches `<table>` mit `<th scope>`
- Eigener Empty State, getrennt nach „keine Daten“ und „keine Treffer für diesen Filter“

## Usability

- Der Systemstatus ist immer sichtbar: Loading, Fortschritt, Erfolg, Fehler.
- Jede asynchrone Ansicht hat Loading-, Empty- und Error-State.
- Fehlermeldungen sagen, was passiert ist und was der User tun kann.
- Fehler verhindern, bevor sie passieren: ungültige Aktionen deaktivieren, Eingaben früh validieren.
- Dialoge und Sheets haben immer einen klaren Ausweg (Abbrechen, `Esc`, Klick daneben).
- Wiedererkennen statt erinnern: benötigte Informationen und Optionen sind sichtbar oder leicht erreichbar.
- Nur anzeigen, was für die Aufgabe gebraucht wird.
- Keine Layoutsprünge: Platz für nachladende Inhalte wird reserviert.
- Animationen respektieren `prefers-reduced-motion`.

## Barrierefreiheit

- WCAG 2.1 AA ist Pflicht, neuere Kriterien aus 2.2 werden berücksichtigt.
- Kontrast mindestens 4,5:1 für Text und 3:1 für große Schrift, Icons und Bedienelemente.
- Alles ist per Tastatur bedienbar, in sinnvoller Reihenfolge.
- Semantisches HTML vor ARIA. Formularfelder haben ein Label.

## Quellen

- [web.dev: Responsive web design basics](https://web.dev/articles/responsive-web-design-basics)
- [MDN: Mobile first](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Responsive/Mobile_first)
- [W3C: Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)
- [Nielsen Norman Group: 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- [Chrome for Developers: Sortable table](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/sortable-table)
