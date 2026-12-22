# UI-Design

Vorlage für die Oberfläche von foot-noted. Der App-Name wird überall so geschrieben: `foot-noted`. Fachliches Verhalten steht in [features.md](features.md), bei Widerspruch gilt features.md. Die allgemeinen Regeln (Responsive, Theme, Icons, destruktive Aktionen, Tabellen) stehen in [ui-guidelines.md](ui-guidelines.md) und werden hier nicht wiederholt.

Klickbares Mockup: https://claude.ai/artifact/A9rREWJ88GRsRNaheFV4Zt (privat). Der Code des Mockups wird nicht übernommen. Wo das Mockup von diesem Dokument abweicht, gilt dieses Dokument.

## Grundsätze

- Ruhig und sachlich, an NotebookLM angelehnt, ohne Google-Branding
- Akzentfarbe Grün
- Geplante, noch nicht verfügbare Funktionen bleiben sichtbar und deaktiviert

## Navigation

- **Desktop:** Header mit App-Name, Notebooks, User (nur Admin), Profil und Über foot-noted, rechts ein Dark/Light-Switch mit Sonne und Mond (textlos, mit `aria-label`) und Abmelden, jeweils Icon mit ausgeschriebenem Label
- **Mobil:** Header nur mit App-Name. Navigation am unteren Rand, mit dem Daumen erreichbar:
  - links `⋮` mit fester Breite, daneben Profil und Notebooks als Icon-Buttons, die sich den restlichen Platz teilen
  - `⋮` öffnet ein Bottom Sheet: Dark/Light-Switch mit Sonne und Mond (rechtsbündig), `User` (nur Admin), `Über foot-noted`, `Abmelden`
  - Das Sheet endet am oberen Rand der Navigation und deckt sie nicht ab. Die Navigation bleibt bedienbar: `⋮` schaltet das Sheet um, ein anderer Eintrag navigiert und schließt es. So trifft ein zweiter Tipp an der Stelle von `⋮` nie `Abmelden`.

## Card-Größen

Startwerte, werden beim Bauen am Inhalt justiert.

| Card | min | max | Flex |
| --- | --- | --- | --- |
| Login | 17.5rem | 24rem | feste Spalte, zentriert |
| Notebook in der Übersicht | 16rem | 22.5rem | wächst, bricht in die nächste Zeile um |
| Quelle | 12rem | 100 % der Spalte | füllt die Spalte |
| Antwort im Verlauf | 16rem | 48rem | füllt die Spalte bis max |
| Token-Kontingent, Profil | 17.5rem | 32.5rem | füllt bis max |
| Dialog | 17.5rem | 25rem | füllt bis max, zentriert |

Ist der Viewport schmaler als `min`, gilt die verfügbare Breite.

## Screens

### Login

Zentrierte Karte mit App-Name, Anmeldefeldern, `Anmelden`, `Passwort zurücksetzen` (deaktiviert) und `Registrieren`. Das Rollen-Dropdown im Mockup existiert nur für den Prototyp, in der App meldet man sich mit Benutzername und Passwort an.

### Notebooks

- Karten mit Name, Anzahl Quellen und Fragen. Aktionen als Icon-Buttons: Öffnen (Pfeil), Umbenennen (Stift), Löschen (Mülleimer, rot)
- Primäraktion `+ Notebook anlegen`
- Demo-Karte an erster Stelle der Liste: ein Rechteck in der Größe einer Notebook-Karte mit gestricheltem Rand und transparentem Hintergrund, der Knopf steht zentriert darin. Admins sehen `+ Demo Notebook für alle anlegen`, solange es kein geteiltes Demo gibt. User sehen `+ Demo Notebook kopieren`, solange ein geteiltes Demo existiert und sie keine Kopie haben. Der Knopf zeigt während der Aktion `Wird angelegt …` bzw. `Wird kopiert …`, ein Fehler (z. B. zu wenig Speicher) steht als Meldung darunter.
- Demo-Notebooks tragen in der Karte das Badge `Demo` und stehen vor den übrigen Notebooks
- Dialog zum Umbenennen: Admins sehen unter dem Namen den Schalter `Als Demo verwenden` mit dem Hinweis „Alle Admins bearbeiten es, User können es kopieren.“ Er wirkt erst mit `Speichern`. Ändert er den Demo-Status, ersetzt im selben Dialog eine Frage die Felder: `Demo tauschen?` (mit dem Namen des bisherigen Demos, Knopf `Tauschen`) oder `Demo zurücknehmen?` („Danach steht Usern keine Demo mehr zur Verfügung. Bereits kopierte Notebooks bleiben erhalten.“, Knopf `Ausschalten`). `Zurück` kehrt zu den Feldern zurück, ohne etwas zu ändern. Ohne vorhandenes Demo schaltet er ohne Frage um. User und Kopien haben keinen Schalter.
- Löschen des geteilten Demos: Der Dialog zeigt unter der Frage eine Warnung in Warnfarbe („Dieses Notebook ist das Demo für alle Admins. Nach dem Löschen können User es nicht mehr kopieren. Bereits kopierte Notebooks bleiben erhalten.“). Kopien und andere Notebooks haben den normalen Dialog.
- Empty State: kurze Erklärung, darunter die Demo-Karte, falls es eine für diese Rolle gibt

### Notebook

Desktop: drei Spalten, ohne Layoutsprünge. Die Quellen-Spalte ist einklappbar, siehe unten. Ausgeklappt wächst die Quellen-Spalte mit dem Viewport von 16,25 rem (260 px) auf höchstens 18,5 rem, ab dieser Breite steht die Statuszeile einer fehlgeschlagenen Quelle (Badge, Retry, Dateigröße) in einer Zeile. Beide Werte sind die Tokens `--sources-column-min` und `--sources-column-max`. Jede Spalte scrollt für sich, die Seite selbst scrollt nicht.

**Quellen-Spalte einklappen (Desktop):** Ein Icon-Button im Kopf der Spalte („Quellen einklappen“, `aria-expanded`) klappt sie zu einer schmalen Leiste (Token `--sources-column-collapsed`) zusammen. Die Leiste zeigt den Button „Quellen ausklappen“ und darunter die Anzahl als Badge. Die Quellenliste ist dann weder sichtbar noch fokussierbar. Den frei werdenden Platz bekommt nur der PDF-Viewer, die Verlauf-Spalte behält ihre Breite. Ein Layoutsprung entfällt durch eine Slide-Animation: Die Quellen-Spalte gleitet heraus, während der PDF-Viewer gegengleich den Platz einnimmt, beim Ausklappen umgekehrt. Dauer und Easing sind die Tokens `--motion-duration-layout` und `--motion-ease-layout`, bei `prefers-reduced-motion: reduce` wechselt die Spalte sofort. Der Zustand liegt im `localStorage` des Browsers, gilt für alle Notebooks und ist ohne oder mit ungültigem Wert ausgeklappt. Mobil gibt es den Button nicht.

Kopf der Quellen-Spalte: Titel „Quellen“, dahinter ein Badge mit der Anzahl aller Quellen, rechtsbündig ein Icon-Button. Er schaltet zwischen Ansichtsmodus (Stift-Icon, „Quellen bearbeiten“) und Bearbeitenmodus (Speichern-Icon, „Bearbeiten beenden“) um und speichert nichts. Startmodus beim Laden: ohne Quellen Bearbeiten, sonst Ansicht. Der Modus wechselt danach nicht von selbst und wird nicht gespeichert.

- **Bearbeitenmodus:** Quellen gruppiert in „Bereit“ (inkl. Unvollständig, in Verarbeitung und im Upload) und „Fehlerhaft“, leere Gruppen entfallen. Upload-Knöpfe, Löschen und Retry sind vorhanden.
- **Ansichtsmodus:** eine Liste ohne Gruppen, ohne Upload-, Lösch- und Retry-Knöpfe. Fehlgeschlagene Quellen werden nicht angezeigt, bei nur fehlgeschlagenen Quellen steht ein Empty-State da.

| Quellen (16,25 bis 18,5 rem) | Verlauf | PDF-Viewer |
| --- | --- | --- |
| Karte pro Quelle: Name, Seitenzahl, Datum mit Tooltip, Status. Darunter `+ PDF hochladen` und `+ URL hinzufügen` und `+ Markdown hinzufügen` (jeweils Preview) | Kopfzeile mit Zurück, Name und Verlauf leeren (Mülleimer, rot). Verlauf. Unten Eingabefeld mit `Fragen`, darunter die Auswahl des KI-Anbieters | Leer bis zum ersten Klick auf Zitat oder Quelle, danach Seite mit markierter Stelle |

Bei einem Demo-Notebook steht im Verlauf-Kopf hinter dem Namen das Badge `Demo`. Beim geteilten Demo steht darunter für Admins die Notiz „Demo-Notebook: Alle Admins bearbeiten es, User können es kopieren.“ Die Kopie eines Users hat nur das Badge.

Unter der Liste steht, wie viel Speicher das geöffnete Notebook belegt, z. B. `0 MB von 97,1 MB belegt`. Das Kontingent gilt pro User über alle Notebooks, deshalb ist die Obergrenze das Kontingent abzüglich dessen, was die anderen Notebooks des Users belegen. Die Upload-Prüfung bleibt beim Gesamtverbrauch.

`+ PDF hochladen` nimmt mehrere PDFs auf einmal an, aus der Dateiauswahl und auf Desktop per Drag and Drop aus dem Explorer. Beim Darüberziehen von Dateien wird der Rahmen gestrichelt grün, der Button zeigt `PDFs hier ablegen`. Die Dateien werden nacheinander hochgeladen. Ein Fehler einer Datei nennt ihren Namen, die übrigen laufen weiter. Ist der Speicher voll, bricht der Upload ab und sagt, wie viele Dateien nicht hochgeladen wurden.

**PDF-Viewer:** Kopf mit Name, darunter die Seitennavigation (Zurück, Seitenfeld, Weiter), darunter die Seite. Die Navigation entfällt bei einer einzigen Seite. Mobil steht die Seite oben, darunter die zentrierte Navigation und ganz unten Zurück-Pfeil und Name, damit alles mit dem Daumen erreichbar ist.

- **Zoom (Desktop):** unten rechts über der Seite eine Leiste mit Minus, Slider, Plus und der Anzeige in Prozent (100 % bis 300 %, Stufen von 25 %). Minus und Plus sind am Ende des Bereichs deaktiviert, alle Elemente haben ein Touch-Ziel von mindestens 44 px. Die Leiste liegt rechts neben den Scrollbalken der Seite. Auf dem Handy gibt es sie nicht.
- **Mausrad:** Das Mausrad allein scrollt die Seite. Mit Strg zoomt es über der Seite eine Stufe je Rastung, der Punkt unter dem Zeiger bleibt stehen. Ein Pinch auf dem Trackpad meldet der Browser als Strg und Mausrad, er zoomt ebenso. Auf dem Handy gibt es keine Maus-Bedienung.
- **Zwei Finger (Handy):** freier Zoom zwischen 100 % und 300 %, nicht an die Stufen gebunden, um die Mitte der Finger. Während die Finger aufliegen skaliert nur eine Vorschau der Seite, beim Loslassen wird sie in der gewählten Größe neu gezeichnet. Mit einem Finger scrollt die Seite nativ, bei 100 % blättert ein Wisch nach links oder rechts. Zwei Finger, die ihren Abstand halten und seitlich gleiten, blättern auch bei Zoom, der Ausschnitt beginnt dann oben links. Ab etwa 10 px Abstandsänderung gilt die Geste als Zoom und blättert nicht.
- **Verschieben (Desktop):** eine vergrößerte Seite folgt der Maus bei gedrückter Taste, der Cursor ist `grab` bzw. `grabbing`. Der Text ist dort nicht markierbar, das Verschieben hat Vorrang. Der Zoom startet je geöffneter Quelle bei 100 %.

Mobil: Der Verlauf füllt den Screen. Quellen öffnen über den Button `#Quellen` mit Anzahl als Badge und rechtsbündigem Stift-Icon (beim Suchen `#Quellen ○ (2/3)`). Das Sheet zeigt die Quellen immer im Bearbeitenmodus, ohne Umschalter, das PDF öffnet im Vollbild mit `Zurück`.

### Verlauf

- Frage rechtsbündig als Blase. Darunter `Gesucht nach: …`, nur wenn die verstandene Frage von der gestellten abweicht (z. B. bei Folgefragen). Der Vergleich ignoriert Groß-/Kleinschreibung, Satzzeichen und Leerzeichen
- Ergebnis je Frage in bis zu vier aufklappbaren Bereichen, jeder mit Titel und Anzahl als Badge. `Erfolgreiche Treffer` (Badge `success`, geöffnet) zeigt die Antwort mit Zitat und Quelle. Bei mehreren Antworten steht stattdessen die Warnung und darunter `Widersprüchliche Treffer` (Badge `warning`, geöffnet) mit allen Antworten. `Unsichere Treffer` (Badge `warning`) listet Quellen mit gefundener Stelle, die keine angezeigte Antwort zitiert: geöffnet, wenn es keine Antwort gibt, sonst geschlossen. `Fehler` (Badge `danger`, geschlossen) nennt Quellen in Verarbeitung oder mit fehlgeschlagener Suche, je mit dem Knopf `Erneut versuchen`, bis die Funktion kommt (#89) deaktiviert. Kopfzeile mind. 44 px hoch, `aria-expanded`, per Tastatur bedienbar. Quellen ohne passende Stelle stehen nirgends, ebenso fehlerhafte Quellen: Sie werden nicht durchsucht und kommen auch im Suchfortschritt nicht vor. Leere Bereiche entfallen. Findet die Suche keine Passage, steht die Meldung `Keine passende Stelle gefunden`; findet sie Passagen, aber keine belegbare Antwort, steht stattdessen, dass die gefundenen Stellen keine belegbare Antwort enthalten, und die Quellen stehen unter `Unsichere Treffer`.
- Über der Antwort (und über `Keine passende Stelle gefunden`) steht klein und gedämpft `Antwort von: <Anbieter>` mit dem Namen des Anbieters, der geantwortet hat (auch bei `Automatisch`, nach einem Wechsel der Kette der neue). Keine Zeile bei Fehlermeldungen und bei Antworten ohne gespeicherten Anbieter. Die Zeile bricht um, statt abgeschnitten zu werden
- Antwort als Karte, darunter ein Zitat-Button pro Beleg: Dateiname, Seite, Datum, Zitat
- Widerspruch als eigene Karte in Warnfarbe mit Icon und `Widersprüchliche Quellen`
- Fehler und Limits als Hinweisbox in Warnfarbe, mit Aktion falls vorhanden (`Erneut versuchen`, `Mit dem nächsten Zugang erneut versuchen`)

### KI-Anbieter wählen

Kompakte Pill ohne sichtbares Label unter dem Eingabefeld der Frage (zugänglicher Name „KI-Anbieter“), niedriger als ein Formular-Select. Sie zeigt den Wert, bei „Automatisch“ zusätzlich den ersten aktiven Anbieter, z. B. „Automatisch · Groq“. Die Einträge sind `Automatisch` und die aktiven Anbieter, die der User nutzen darf. Kein Popover, kein Gear.

### User (Admin)

- Tabelle: Nickname, Notebooks, Speicher, Letzter Login, Aktionen
- Hinter dem Nickname: Schloss offen oder geschlossen (protected), Teilen-Icon bei freigegebenem User
- Aktionen Desktop: Icon-Buttons für Freigabe erteilen (Teilen) bzw. Freigabe entziehen (X, rot), Protected (Schloss) und User löschen (Mülleimer, rot)
- Sortierbar nach allen Datenspalten, filterbar nach Nickname, Freigabe und Protected. Anzahl und Pagination zählen User, aufgeklappte Notebook-Zeilen zählen nicht mit.
- Aktionen Mobil: `⋮` öffnet die Aktionen als Bottom Sheet
- User sind aufklappbar. Pro Notebook eine Zeile: Quellen, Speicher, letzte Frage, Löschen (Mülleimer, rot). Sortierbar nach Quellen, Speicher und letzter Frage, Default ist die neueste Frage zuerst, Notebooks ohne Frage zuletzt.
- Darunter die Karte „Gemeinsames Token-Kontingent“: Verbrauchsbalken, Zeit bis zum Reset, Limit, Zeitfenster, `Speichern`

### Über foot-noted

Seite nur für eingeloggte Nutzer. Eine Karte „Version“ als Beschreibungsliste mit zwei Zeilen (Label links, Wert rechts): „Version“ mit gekürztem Commit-Hash und Build-Datum, „Quellcode“ mit GitHub-Icon, Link zum Repository und External-Link-Icon (neuer Tab). Auf Mobil zeigt der Link nur `/foot-noted/`, der zugängliche Name enthält die volle URL. Darunter die Karte „Verwendete Bibliotheken“ als Liste der direkten Dependencies mit Version und Lizenz. Ohne Daten erscheint ein Hinweis, bei einem Ladefehler die Fehlermeldung mit `Erneut versuchen`.

### Profil

Vier Karten: Darstellung (Dark/Light-Switch mit Sonne und Mond, rechtsbündig, auf Mobil zusätzlich im `⋮`-Sheet erreichbar), E-Mail-Adresse (mit deaktiviertem `E-Mail verifizieren`), Passwort ändern, KI-Anbieter & Keys (dichte Liste mit Checkbox, Griff und Pfeil-Buttons pro Anbieter zum Umsortieren, für Admins darunter die Freigabe pro Anbieter). Dazu kommt bei einem eigenen Key die Karte Claude-API-Key. Für Admins gibt es zusätzlich die Karte „KI-Provider (Vorschau)“ mit kurzer Beschreibung und dem deaktivierten Button `+ KI-Provider hinzufügen` (Preview). Sie stehen als horizontal zentrierte Flex-Spalten (min 17,5 rem, max 32,5 rem, wachsen bis max) nebeneinander, soweit der Platz reicht, brechen in die nächste Zeile um und stehen auf Mobil untereinander.

Darunter steht „Konto löschen“ als eigene Danger Zone, nicht als vierte Karte: ein abgesetzter Abschnitt mit Rahmen und Titel in `danger` (max 32,5 rem, zentriert), einem Text zu den Folgen und dem Button `Konto löschen` mit Mülleimer-Icon. Bei einem Admin- oder geschützten Konto bleibt der Abschnitt sichtbar, der Button ist dann deaktiviert und erklärt den Grund.

## Design Tokens

| Token | Verwendung | Light | Dark |
| --- | --- | --- | --- |
| `bg` | Seitenhintergrund, PDF-Fläche | `#e6e9ee` | `#080a0e` |
| `app` | App-Hintergrund | `#f4f6f9` | `#11151c` |
| `card` | Karten, Header, Eingaben | `#ffffff` | `#1b212c` |
| `text` | Text | `#17202e` | `#eef1f6` |
| `muted` | Sekundärtext | `#4d596b` | `#aeb9c9` |
| `line` | Rahmen, Trennlinien | `#d8dee7` | `#313a49` |
| `accent` | Primäraktion, aktiver Zustand | `#1b6e3c` | `#6fdc9c` |
| `on-accent` | Text auf `accent` | `#ffffff` | `#06210f` |
| `soft` | Frage-Blase | `#e3f1e8` | `#173525` |
| `success` | Erfolgsstatus, Text auf `success-bg` | `#1b6e3c` | `#6fdc9c` |
| `success-bg` | Fläche eines Erfolgs-Badges | `#e3f1e8` | `#173525` |
| `warn` | Warntext, Rahmen bei Widerspruch, Text auf `warn-bg` | `#7a4200` | `#ffc46b` |
| `warn-bg` | Warnflächen, Fläche eines Warn-Badges | `#fff1d6` | `#3b2d10` |
| `danger` | Destruktive Aktionen, Fehlerstatus, Text auf `danger-bg` | `#a32020` | `#ff9a9a` |
| `danger-bg` | Fläche eines Fehler-Badges | `#fde4e4` | `#3d1c1c` |
| `highlight` | Markierte Stelle im PDF | `#ffe27a` | `#ffe27a` |

- Status-Badges (`success`, `warn`, `danger`) sind im Light Theme solide Flächen (`*-bg`), im Dark Theme nur eine Outline in der Statusfarbe
- Schrift: Inter für Text, Space Grotesk (600) für Überschriften
- Radien: Buttons und Eingaben 10 px, Zitate 11 px, Karten 14 px, Bottom Sheet 20 px
