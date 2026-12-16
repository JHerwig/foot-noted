# ADR 0006: Sicherheitsinvarianten in der Datenbank erzwingen, weil die Supabase-APIs öffentlich sind

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

Mit Supabase ist unser Next.js-Server nicht der einzige Zugang zum System. Die Auth API, die Data API (PostgREST) und die Storage API sind über das Internet mit dem Publishable Key erreichbar, der bewusst öffentlich ist, und ein eingeloggter User besitzt ein gültiges Access Token.

Das System ist damit in Bezug auf die Durchsetzung dezentral: Eine Regel, die nur in unserem Servercode existiert, kann durch einen direkten Aufruf von Supabase umgangen werden.

## Risikoanalyse

| Risiko | Beispiel | Auswirkung | Gegenmaßnahme |
|---|---|---|---|
| Registrierung an unserer App vorbei | `POST /auth/v1/signup` | Account-Limit und Rate Limit der Registrierung sind wirkungslos | Öffentliche und anonyme Signup-Endpunkte von Supabase deaktiviert. Die Registrierung auf der Webseite bleibt offen und legt Accounts serverseitig über die Admin-API an |
| Protected User ändert Credentials | `PUT /auth/v1/user` mit neuem Passwort | Der geteilte Testaccount kann übernommen werden, Reviewer sind ausgesperrt | Datenbank-Trigger auf `auth.users` lehnt Änderungen an Passwort und Login-Kennung von protected Usern ab |
| Protected User oder Admin wird auf anderem Weg gelöscht | Löschung über einen Codepfad, der die Prüfung auslässt | Testzugang oder Admin-Zugang geht verloren | Datenbank-Trigger lehnt die Löschung ab |
| Rechteausweitung | Update der eigenen Profilzeile, um Admin, protected oder Key-Freigabe zu setzen | Adminrechte oder Nutzung des API-Keys des Betreibers | Privilegierte Spalten sind für die Rolle `authenticated` nicht schreibbar, erzwungen durch Grants und RLS |
| Zugriff auf Daten anderer User | Abfrage von `/rest/v1/...` mit fremden IDs | Datenleck | RLS auf jeder exponierten Tabelle aktiviert, Default Deny |
| Zugriff auf Dateien anderer User | Abruf eines fremden Objekts aus Storage | Datenleck | Privater Bucket mit Ownership-basierten Policies |
| Upload an unserer Validierung vorbei | Direkter Upload in Storage | Dateien, die keine PDFs oder zu groß sind | Bucket-Limits für Größe und Typ. Eine Datei wird erst nach serverseitiger Validierung ihres Inhalts zur Quelle |
| Brute Force an unserer App vorbei | `POST /auth/v1/token` in einer Schleife | Unser Login-Rate-Limit greift nicht | Supabase-eigene Rate Limits, restriktiv konfiguriert. Restrisiko, siehe Konsequenzen |

## Alternativen

- **Prüfungen nur in der Anwendung.** Einfach zu schreiben und zu testen, aber wirkungslos gegen direkte API-Aufrufe.
- **Publishable Key verstecken und allen Traffic über unseren Server proxen.** Erhöht den Aufwand für Angreifer, aber der Key ist dafür gemacht, öffentlich zu sein. Das wäre Security through Obscurity.
- **Better Auth ohne öffentliche Supabase Auth.** Entfernt die Auth API als Zugang, zu den in [ADR 0005](0005-supabase-auth.md) beschriebenen Kosten. Data und Storage API müssten trotzdem abgesichert werden.
- **Invarianten dort erzwingen, wo die Daten liegen**, mit RLS, Grants und Triggern.

## Entscheidung

Jede Regel, die Daten oder Accounts schützt, wird in Supabase selbst erzwungen: RLS und Grants für Zugriffe, Datenbank-Trigger für Invarianten bei Zustandsänderungen wie protected User, und Konfiguration für Signup und Rate Limits.

Prüfungen in den Use Cases bleiben bestehen. Sie liefern verständliche Fehlermeldungen und die erste Verteidigungslinie, aber keine Sicherheitseigenschaft hängt allein von ihnen ab.

## Konsequenzen

- Jede Gegenmaßnahme braucht einen Integrationstest, der Supabase direkt aufruft, ohne über unsere App zu gehen.
- Trigger und Policies sind Teil der versionierten Migrationen.
- Manche Regeln existieren doppelt, im Use Case und in der Datenbank. Diese Duplikation ist gewollt.
- Ein Trigger auf `auth.users` hängt von einem Schema ab, das Supabase verwaltet. Supabase-Upgrades können ihn betreffen, was die Integrationstests abfangen müssen.
- Loginversuche gegen die Auth API werden nur von Supabase begrenzt. Dieses Restrisiko wird für ein Präsentations-Deployment akzeptiert und muss vor produktivem Einsatz neu bewertet werden.
- Bereits ausgestellte Access Tokens bleiben bis zum Ablauf gültig, auch nach Logout oder Account-Löschung. Die Token-Laufzeit muss kurz gehalten werden.
