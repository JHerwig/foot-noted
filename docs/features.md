# Featureset

## Ziel

foot-noted ist ein NotebookLM-Klon als deployte Web-App: PDFs hochladen, Fragen dazu stellen, eine Antwort mit belegenden Zitaten erhalten und von jedem Zitat zur Stelle im PDF springen.

Hauptpfad: Login → Notebook → Upload → Frage → Antwort mit Zitaten → Sprung zur Quelle.

## Scope

F1 bis F10.

## Nicht-Ziele

- Andere Quellen als PDFs (Word, Webseiten, YouTube). URLs und Markdown-Dateien gibt es nur als Feature Preview (F10).
- Audio-Zusammenfassungen, Mindmaps und andere Studio-Features von NotebookLM
- Teilen von Notebooks oder Zusammenarbeit
- Fragen über mehrere Notebooks hinweg
- E-Mail-Versand (damit auch kein funktionierender Passwort-Reset und keine E-Mail-Verifizierung, in der UI nur als deaktivierte Platzhalter)
- Social Login
- Weitere Rollen außer User und Admin
- Mehrsprachige UI
- Texterkennung für Scans ist optional und kommt erst nach der Pflicht

## Layout

- **Desktop:** drei feste Spalten: Quellen, Verlauf, PDF-Viewer. Die rechte Spalte ist leer, solange nichts angeklickt wurde, damit es keine Layoutsprünge gibt.
- **Quellen-Spalte:** Kopf mit Anzahl-Badge und Umschalter zwischen Ansichts- und Bearbeitenmodus (Start: Bearbeiten ohne Quellen, sonst Ansicht). Bearbeiten gruppiert nach „Bereit“ und „Fehlerhaft“ und bietet Upload, Löschen und Retry. Die Ansicht zeigt nur nicht fehlgeschlagene Quellen, ohne diese Knöpfe.
- **Mobil:** Quellen über den Header `#Quellen` mit Anzahl-Badge und Stift-Icon, das Sheet zeigt immer den Bearbeitenmodus. Während einer Suche mit Fortschritt `#Quellen ○ (2/4)`. Das PDF öffnet im Vollbild, mit Zurück-Button zum Verlauf.

## F1: Authentifizierung

Registrierung, Login und Trennung der Nutzerdaten.

- Registrierung mit Benutzername und Passwort über Supabase Auth, Hashing mit bcrypt. Abgeschaltet ist nur der öffentliche Signup-Endpunkt von Supabase. Die Registrierung auf der Webseite bleibt offen, unser Server legt die Accounts über die Admin-API an. Siehe [ADR 0005](adr/0005-supabase-auth.md).
- Maximal 10 Accounts insgesamt, inkl. Admin und Testuser. Die Grenze ist per `.env` einstellbar. Ist sie erreicht, zeigt die Registrierung „Aktuell sind keine weiteren Registrierungen möglich.“, der Login funktioniert weiter. Siehe [ADR 0003](adr/0003-accept-registration-slot-exhaustion.md).
- Login und Logout, Session in `HttpOnly`-, `Secure`-, `SameSite`-Cookie
- CSRF-Schutz für alle zustandsändernden Requests
- Rate Limiting auf Login und Registrierung, gegen Brute Force und Massenregistrierung
- Geschützte Routen und serverseitige Ownership-Prüfung, getestet gegen Zugriff auf fremde Ressourcen. Keine Ausnahme für Admins, bis auf das geteilte Demo-Notebook (siehe F2).
- Die Seite „Über foot-noted“ (nur nach Login) zeigt Version (gekürzter Commit-Hash und Build-Datum) und die direkten Dependencies mit Version und Lizenz. Die Daten entstehen zur Build-Zeit in `.generated/about.json` (`scripts/generate-about-data.mjs`). Erreichbar im Header (Desktop) und im „Mehr“-Sheet (Mobil).
- Platzhalter für „E-Mail verifizieren“ und „Passwort zurücksetzen“: sichtbar, aber deaktiviert, mit Tooltip, dass die Funktion noch nicht verfügbar ist. Der Tooltip ist auch per Tastatur und per Tap auf dem Handy erreichbar. Kein Backend dahinter.
- Der Admin-Account wird beim Seeding angelegt, mit den Credentials aus `.env`. Eine nachträgliche Änderung der Credentials in `.env` wird erst mit einem DB-Reset wirksam. Dieser Hinweis steht auch in README und `.env.example`.
- User-Profil mit „Passwort ändern“, abgesichert durch Eingabe des aktuellen Passworts
- User-Profil mit „Konto löschen“, nur für Nicht-Admins und mit Bestätigung. Löscht auch Notebooks, Quellen, Dateien, Index, Verlauf und hinterlegte API-Keys. Das Verbot für Admins wird serverseitig durchgesetzt.
- Die E-Mail-Adresse ist optional und wird für den späteren Passwort-Reset benötigt. Registrierung und Login laufen über den Benutzernamen, intern als synthetische Adresse `<username>@users.invalid`. Die echte E-Mail-Adresse liegt in der Profiltabelle.
- User-Profil mit „E-Mail-Adresse eintragen oder ändern“, nur für User, die nicht protected sind. Aktuell ohne E-Mail-Verifikation.
- Ein Admin kann User als „protected“ markieren. Protected User können weder ihr Passwort oder ihre E-Mail-Adresse ändern noch gelöscht werden. Serverseitig durchgesetzt, in der UI deaktiviert mit Tooltip. Der Testuser für die Abgabe wird protected.

## F2: Notebooks

Verwaltung der eigenen Notebooks.

- Auflisten (nur eigene, inkl. Empty State) und anlegen
- Umbenennen, inkl. Validierung des Namens
- Löschen mit Bestätigung. Entfernt auch Quellen, Dateien, Index und Verlauf.

### Demo-Notebook

Ein Admin baut das Demo-Notebook in der App, User kopieren es. Siehe [ADR 0016](adr/0016-admin-crafted-demo-instead-of-generated.md).

- Ein Notebook trägt die Markierung `demo_kind`: `shared` ist das Demo der Admins, `copy` die Kopie eines Users. Es gibt höchstens ein geteiltes Demo. Der Titel hat damit nichts zu tun. Die Markierung setzen nur Datenbankfunktionen, nie der Client.
- Alle Admins teilen das geteilte Demo: Sie lesen es mit Quellen, Dateien und Verlauf, benennen es um, laden Quellen hoch oder löschen sie, stellen Fragen und löschen das Notebook. Der Dialog zeigt dabei eine zusätzliche Warnung: Das Notebook gehört allen Admins, User können es danach nicht mehr kopieren, bereits kopierte Notebooks bleiben erhalten. Kopien der User bleiben vom Löschen unberührt. Alle anderen Notebooks eines Admins und alle Kopien bleiben privat. Dateien und Speicherkontingent gehören dem Besitzer: Lädt ein anderer Admin eine PDF hoch, zählt ihre Größe gegen dessen Kontingent. Lesen erlaubt die Datenbank (RLS), Hochladen, Löschen, Wiederholen und der Verlauf laufen mit dem Secret Key und prüfen im App-Code, dass der Aufrufer Admin und das Notebook das geteilte Demo ist. Normale User und alle anderen Notebooks bleiben ausgeschlossen.
- Ein Admin legt es mit „+ Demo Notebook für alle anlegen“ an, solange es kein geteiltes Demo gibt. Das Notebook ist leer und heißt „Demo“. Im Dialog zum Umbenennen schaltet „Als Demo verwenden“ ein Notebook zum Demo oder nimmt es zurück, mit Bestätigung beim Tauschen und beim Ausschalten.
- Ein User kopiert es mit „+ Demo Notebook kopieren“, solange ein geteiltes Demo existiert und er keine Kopie hat. Die Kopie enthält alle fertig verarbeiteten Quellen mit Dateien und den ganzen Verlauf, gehört nur dem User und zählt gegen sein Speicherkontingent. Das braucht keinen API-Key. Spätere Änderungen am Demo erreichen die Kopie nicht.
- Demo-Notebooks tragen in der Liste das Badge „Demo“ und stehen an erster Stelle. Das geteilte Demo zeigt Admins im Header einen Hinweis.

## F3: Quellen

PDFs hochladen, verarbeiten und löschen. Siehe [ADR 0001](adr/0001-pdf-processing-and-citation-highlighting.md) und [ADR 0009](adr/0009-pdf-processing-stack.md).

- Upload mit Prüfung per Magic Bytes und serverseitig generierten Dateinamen
- Limits per `.env`, Defaults: 20 MB pro Datei, 300 Seiten pro PDF, 100 MB Speicher pro User über alle Notebooks. Die Quellen-Spalte zeigt je Notebook nur dessen eigenen Verbrauch und als Obergrenze den Platz, den es noch nutzen kann (Kontingent abzüglich der anderen Notebooks des Users), z. B. `0 MB von 97,1 MB belegt`
- Textextraktion für digitale Seiten: Text pro Seite inkl. Seitenzahl, Herkunft und Position
- PDF-Parsing hat ein Zeit- und Speicherlimit, gegen Decompression Bombs
- Chunking und Indexierung, der Bezug zur Fundstelle bleibt erhalten
- Sichtbarer Verarbeitungsstatus: in Verarbeitung, bereit, fehlgeschlagen
- Verwenden Cloudflare oder Groq Inhalte zum Training, weist die UI vor dem Upload darauf hin
- Pro Quelle wird das Originaldatum aus den Metadaten des PDFs ausgelesen und in der Quellenliste sowie bei jedem Zitat angezeigt. Ein Tooltip auf dem Datum (Desktop: Hover und Fokus, Mobil: Longpress) erklärt, woher es stammt:
  1. `xmp:CreateDate` (XMP-Metadaten): „Erstellungsdatum der PDF-Datei laut XMP-Metadaten. Es kann vom Datum des Dokuments abweichen, z. B. nach einem Scan oder erneuten Export.“
  2. Fallback `CreationDate` (Document Information Dictionary): „Erstellungsdatum aus den älteren PDF-Dateiinformationen, da keine XMP-Metadaten vorhanden sind. Es wird von manchen Programmen nicht oder falsch gesetzt und kann vom Datum des Dokuments abweichen.“
  3. Ist beides nicht vorhanden oder nicht lesbar, wird kein Datum angezeigt.
- Quellen auflisten und löschen. Löschen entfernt Datei, extrahierten Text und Index. Im Verlauf erscheint eine gelöschte Quelle weiterhin, aber durchgestrichen.

## F4: Fragen und Antworten

Chat über die Quellen eines Notebooks. Siehe [ADR 0002](adr/0002-generated-answers-with-citations.md), zur Suche [ADR 0010](adr/0010-full-text-search-with-query-rewriting.md).

- LLM-Provider hinter einem Interface, mit Implementierungen für Claude, Cloudflare Workers AI und Groq sowie einem Test-Fake. Siehe [ADR 0007](adr/0007-no-subscription-usage-free-tier-provider.md) und [ADR 0020](adr/0020-accesses-with-order-and-approval.md).
- Zu jeder Eingabe werden alle Quellen des Notebooks durchsucht, jede mit eigenem Ladeindikator. Retrieval ist auf die Quellen des Notebooks beschränkt, Prompt Injection wird berücksichtigt.
- Das Ergebnis ist eine generierte Antwort. Darunter stehen alle Quellen, die sie belegen, jeweils mit Seite und Zitat.
- Zitate werden serverseitig gegen die Quelle validiert. Angezeigt werden nur bestätigte Zitate, eine Antwort ohne bestätigtes Zitat wird nicht angezeigt.
- Kein Streaming: Bis das Ergebnis fertig und validiert ist, läuft ein Ladeindikator.
- Widersprechen sich die Quellen, steht zuerst eine Warnung, darunter unter „Widersprüchliche Treffer“ alle Antworten mit ihren Quellen und Zitaten. Keine Mehrheitslogik, keine Antwort gilt automatisch als richtig.
- Externe Bilder aus Modellausgaben werden nicht gerendert, gegen Exfiltration über Markdown
- Ein Verlauf pro Notebook, persistiert, mit Clear-Funktion
- Folgefragen nutzen den Verlauf als Kontext. Die verstandene Frage wird angezeigt, wenn sie von der gestellten abweicht (Groß-/Kleinschreibung, Satzzeichen und Leerzeichen zählen nicht), z. B. „Gesucht nach: Kündigungsfrist für den Vermieter“.

## F5: Zitatnavigation

Vom Zitat zur Stelle in der Quelle. Siehe [ADR 0001](adr/0001-pdf-processing-and-citation-highlighting.md) und [ADR 0009](adr/0009-pdf-processing-stack.md).

- PDF-Viewer in der App, Seiten sind gezielt ansteuerbar. Bei einer einzigen Seite entfällt die Seitennavigation. Mobil blättert ein Wisch nach links oder rechts, bei Zoom das seitliche Gleiten mit zwei Fingern.
- Zoom von 100 % bis 300 %: Slider mit Plus und Minus (je eine Stufe von 25 %), Strg und Mausrad über der Seite, auf dem Handy zwei Finger, stufenlos und ohne Zoom-Leiste. Eine vergrößerte Seite scrollt und lässt sich mit gedrückter Maustaste verschieben.
- Klick auf ein Zitat öffnet die Quelle und markiert den Text exakt (digitale Seiten)

## F6: Persistenz

Nach dem Neuladen ist alles noch da.

- Session, Notebooks, Quellen, Verlauf und klickbare Zitate überstehen einen Reload, abgesichert durch einen E2E-Test

## F7: Fehlerfälle

Verständliche Meldungen mit Handlungsoption.

- Kaputte oder nicht lesbare PDFs, inkl. passwortgeschützter Dateien
- Keine Passage gefunden: „Keine passende Stelle gefunden“. Passagen gefunden, aber kein bestätigtes Zitat: Hinweis, dass die gefundenen Stellen keine belegbare Antwort enthalten, die Quellen stehen unter „Unsichere Treffer“
- Suche scheitert bei einem Teil der Quellen (Timeout, Rate Limit, noch in Verarbeitung): Antwort und Zitate aus den übrigen Quellen werden angezeigt, die fehlenden Quellen mit Grund benannt, mit „Erneut versuchen“ pro Quelle. Nach dem Retry wird erneut auf Widersprüche geprüft.
- Gescannte PDFs ohne verfügbare Texterkennung: reine Scans mit verständlicher Meldung ablehnen, gemischte PDFs annehmen und fehlende Seiten anzeigen (siehe [ADR 0001](adr/0001-pdf-processing-and-citation-highlighting.md))
- Ausfälle des KI-Providers (Timeout, Rate Limit, nicht erreichbar), mit Möglichkeit zum erneuten Versuch

## F8: Mobile

Alle Funktionen sind auf dem Handy benutzbar, ab 360 px.

- Responsives Layout mit Navigation zwischen Quellen, Verlauf und Viewer, siehe „Layout“
- E2E-Test des Hauptpfads auf Desktop und Mobile

## F9: API-Keys und Token-Limits

Regelt, wer mit wessen API-Key das LLM nutzt. Eine Claude Subscription wird nicht verwendet, weder die des Betreibers noch die der User, siehe [ADR 0007](adr/0007-no-subscription-usage-free-tier-provider.md).

### KI-Anbieter, Freigabe und Reihenfolge

Es gibt vier KI-Anbieter, siehe [ADR 0020](adr/0020-accesses-with-order-and-approval.md):

1. **Eigener Claude-Key** des Users. Nutzbar, sobald ein gültiger Key gespeichert ist.
2. **Admins Claude-Key.** Der gespeicherte Claude-Key des Admins, der für freigegebene User mitverwendet wird. Er steht nur zur Verfügung, solange der Admin einen Key gespeichert hat.
3. **Cloudflare:** `gpt-oss-120b` über Cloudflare Workers AI, siehe [ADR 0011](adr/0011-free-tier-cloudflare-with-groq-fallback.md) für die Modellwahl.
4. **Groq:** dasselbe Modell über Groq.

Auf der Profilseite steht eine Karte „KI-Anbieter & Keys“ mit der Liste der Anbieter.

- **Aktivieren.** Jeder Eintrag hat eine Checkbox. Ein Anbieter, den der User nicht nutzen darf, ist ausgegraut und per Tooltip erklärt (kein Key gespeichert, nicht freigegeben, kein Key des Admins).
- **Reihenfolge.** Die Liste lässt sich per Drag and Drop umsortieren, gleichwertig per Pfeil-Buttons und Tastatur. Gefragt wird mit den aktiven Anbietern von oben nach unten. Ist einer am Limit, nicht erreichbar oder zu langsam, wird der nächste versucht. Ein abgelehnter Key oder fehlendes Guthaben stoppt die Kette.
- **Antwort von.** Über jeder Antwort und über „keine passende Stelle“ steht „Antwort von: <Anbieter>“, auch bei „Automatisch“ und nach einem Wechsel bei Limit, Timeout oder Ausfall: Genannt wird der Anbieter, der die Antwort geliefert hat, nach „Mit dem nächsten Zugang erneut versuchen“ also der nächste. Der Anbieter wird im gespeicherten Ergebnis der Frage abgelegt und bleibt im Verlauf erhalten. Bei Fehlermeldungen ohne Antwort und bei Antworten von vor dieser Funktion steht keine Zeile. Die Umformulierung der Frage zählt nicht.
- **Voreinstellung.** Wer nie gewählt hat, bekommt die Reihenfolge des Admins. Es gibt keine eigene globale Voreinstellung.
- **Freigabe.** Der Admin stellt in derselben Karte pro geteiltem Anbieter (Admins Claude-Key, Cloudflare, Groq) per Checkbox „<Anbieter> nur für freigegebene Nutzer“ ein, ob er für alle gilt oder nur für freigegebene Nutzer. Voreinstellung: Cloudflare und Groq für alle, Admins Claude-Key nur für freigegebene Nutzer. Die Freigabe pro User gilt für alle Anbieter, die nur für freigegebene Nutzer gelten. Der Admin darf immer.
- Entzug der Freigabe und Einschränkung eines Anbieters wirken sofort. Was ein User nutzen darf, wird bei jeder Frage serverseitig entschieden. Lässt es sich nicht lesen, wird kein geteilter Anbieter verwendet.

Ein User ohne nutzbaren aktiven Anbieter kann nicht suchen und bekommt den Hinweis, einen eigenen Key zu hinterlegen. Es gibt keine Erkennung von Self-Hosting.

Hinterlegte API-Keys werden verschlüsselt gespeichert, nie an den Client zurückgegeben und nie geloggt.

Beim Speichern prüft der Server den Key beim Anbieter ([ADR 0018](adr/0018-check-api-keys-when-saving.md)). Ein Key ohne Guthaben oder am Limit gilt als gültig. Ein abgelehnter Key wird nicht gespeichert, der User sieht eine Warnung. Ist der Anbieter nicht erreichbar, wird der Key ebenfalls nicht gespeichert, mit dem Hinweis, es später noch einmal zu versuchen.

### Token-Limits

- Alle, die den Admins Claude-Key nutzen (inkl. Admin), teilen sich einen Topf. Er gilt nur für diesen Anbieter, nicht für Cloudflare und Groq. Der Admin stellt Limit und Zeitfenster ein. Nach Ablauf des Zeitfensters ist das Kontingent wieder frei.
- Ist der Topf leer, wird der Admins Claude-Key übergangen und die Frage geht an den nächsten aktiven Anbieter des Users. Nur wenn keiner übrig ist, nennt die Antwort das aufgebrauchte gemeinsame Kontingent, getrennt von der Meldung bei Rate Limits der Provider.
- Die Rate Limits von Cloudflare und Groq gelten für alle, die den jeweiligen Anbieter nutzen, gemeinsam. Sie werden getrennt vom Topf erkannt, die Meldung nennt, dass das gemeinsame Kontingent erschöpft ist.
- Für eigene Keys gelten diese Grenzen nicht. Limits des Providers werden an der API-Antwort erkannt und getrennt angezeigt: Rate Limit (mit Zeitpunkt, ab dem es weitergeht) und aufgebrauchtes Guthaben.
- Ist der eigene Key abgelehnt oder ohne Guthaben, wird nicht automatisch gewechselt. Der User sieht den Hinweis und das Angebot, zum nächsten aktiven Anbieter zu wechseln (#279).

### Admin-Oberfläche

- Pro User sichtbar: Nickname, Anzahl der Notebooks, belegter Speicherplatz, letzter Login, freigegeben, protected
- Ein User ist aufklappbar. Pro Notebook sichtbar: Anzahl der Quellen, belegter Speicherplatz, Datum der letzten Frage. Notebooks werden nur nummeriert, ohne ihren Namen.
- Aktionen: Freigabe erteilen und entziehen (sie gilt für alle Anbieter, die nur für freigegebene Nutzer gelten, siehe F9), „protected“ setzen, User löschen, Limit und Zeitfenster des Topfs einstellen
- „Notebook löschen“ für einzelne Notebooks anderer User, mit Bestätigung. Entfernt auch Quellen, Dateien, Index und Verlauf. Serverseitig nur für Admins.
- „User löschen“ mit Bestätigung. Löscht alle Daten des Users wie bei „Konto löschen“ (F1) und macht seinen Registrierungsplatz frei. Auch die Dateien des Users im Speicher werden entfernt, ebenso bei „Konto löschen“. Admins und protected User können nicht gelöscht werden, serverseitig durchgesetzt.
- Kein Lesezugriff auf Inhalte anderer User (Notebooknamen, Dateien, Verläufe), auch nicht per API
- Admin-Funktionen werden serverseitig autorisiert, getestet gegen Zugriff durch normale User

### KI-Anbieter wählen

Unter dem Eingabefeld der Frage steht eine kompakte Auswahl als Pill ohne sichtbares Label (für Screenreader „KI-Anbieter“). Die Pill zeigt den Wert, bei „Automatisch“ zusätzlich den ersten aktiven und nutzbaren Anbieter der Reihenfolge, z. B. „Automatisch · Groq“. Ohne solchen Anbieter steht dort nur „Automatisch“.

- **Automatisch** ist die Voreinstellung. Gefragt wird mit den aktiven Anbietern in der Reihenfolge der Liste, bei Limit oder Ausfall kommt der nächste dran.
- Dazu kommt jeder aktive Anbieter der Liste, den der User nutzen darf. Wählt der User einen davon, wird nur dieser benutzt. Fällt er aus oder ist am Limit, erscheint die Meldung mit dem Angebot, zum nächsten aktiven Anbieter zu wechseln. Es gibt keinen automatischen Wechsel.
- Die Wahl wird serverseitig gespeichert (`access_preferences.preferred`) und bleibt nach dem Neuladen. Ist der gewählte Anbieter nicht mehr nutzbar oder abgewählt, gilt wieder Automatisch. Ob ein Anbieter genutzt werden darf, entscheidet bei jeder Frage der Server.
- Hat der eigene Key kein Guthaben oder wird er abgelehnt, bietet die Meldung ebenfalls den Wechsel zum nächsten aktiven Anbieter an, nur für diese eine Frage.

## F10: Feature Previews

Sichtbare Platzhalter für mögliche Erweiterungen. Als Vorschau gekennzeichnet, deaktiviert mit Tooltip wie die Platzhalter in F1, ohne Backend.

### Mehrere KI-Provider

Die vier Anbieter samt Reihenfolge und Wechsel bei Limit (F9) sind funktional und nicht Teil dieser Vorschau. Vorschau sind die Erweiterungen, als Karte im Profil des Admins:

- Jeder User kann beliebig viele weitere KI-Provider einrichten
- Jeder Provider hat ein einstellbares Token-Kontingent
- Ist das Kontingent erreicht, wird zum nächsten Provider in der Reihenfolge gewechselt

### URLs als Datenquelle

- Neben PDFs können URLs als Quelle zu einem Notebook hinzugefügt werden

### Markdown als Datenquelle

- Neben PDFs können Markdown-Dateien (`.md`) als Quelle zu einem Notebook hinzugefügt werden

## Release

- Deployment auf Vercel und Supabase Cloud, siehe [ADR 0008](adr/0008-hosting-vercel-and-supabase.md)
- Testuser für die Abgabe: reproduzierbar anlegbar, protected, mit Freigabe für den Admins Claude-Key, keine Zugangsdaten im Repo
- README: Setup, Start, Tests, Env-Variablen, Architekturüberblick, bekannte Grenzen

## Optional: Scans

- Texterkennung für Seiten ohne Textebene. Nur verfügbar bei Providern, bei denen das Flag „KI-Bilderkennung (Visual Recognition)“ gesetzt ist.
- Das Flag kann aktuell nur ein Admin ändern. User sehen es nicht.
- Klick auf ein Zitat öffnet die Seite, markiert sie und zeigt den zitierten Text daneben

## Offene Entscheidungen

- **Im Refinement von M7:** Werte für Token-Limit und Zeitfenster, und was zum Verbrauch zählt
- **Nach dem Techstack:** ob es einen Daily Reset der Accounts per Cron gibt
