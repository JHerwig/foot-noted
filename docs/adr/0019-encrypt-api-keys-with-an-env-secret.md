# ADR 0019: API-Keys mit AES-GCM und einem Secret aus der Umgebung verschlüsseln

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

User können einen eigenen API-Key hinterlegen (F9). Keys sind verschlüsselt zu speichern, dürfen nie an den Client zurückgegeben und nie geloggt werden. Gesucht ist eine Lösung, die ohne zusätzliche Dienste auf Vercel und Supabase auskommt.

## Alternativen

- **Supabase Vault.** Bindet die Verschlüsselung an die Datenbank. Die Entschlüsselung läuft dann in SQL, und das Secret liegt im selben Dienst wie die Daten.
- **KMS eines Cloud-Anbieters.** Stärkste Trennung, aber ein weiterer Dienst, Konto und Kosten für ein Testprojekt.
- **Klartext hinter RLS.** Widerspricht der Anforderung.

## Entscheidung

Der Server verschlüsselt jeden Key mit AES-256-GCM (Node `crypto`, frischer IV pro Key, Format `v1.<iv>.<tag>.<ciphertext>`). Das Secret (`KEY_ENCRYPTION_SECRET`, 32 Bytes base64) steht in der Umgebung des Servers, nicht in der Datenbank. Die Tabelle `user_api_keys` hat RLS ohne jede Policy: Keys laufen nie über die Data API, auch nicht zum Besitzer. Nur der Server mit dem Secret Key liest und schreibt. Die Oberfläche kennt nur die letzten vier Zeichen (`hint`).

## Konsequenzen

- Wer die Datenbank allein bekommt (Backup, SQL-Zugriff), kann die Keys nicht lesen. Wer zusätzlich das Secret hat, kann es.
- Ein geändertes Secret macht gespeicherte Keys unlesbar. Sie gelten dann als nicht vorhanden, und der User hinterlegt sie neu. Eine Rotation mit Neu-Verschlüsselung gibt es nicht; das Format trägt eine Version für später.
- Ohne Secret läuft die App, Keys lassen sich aber weder speichern noch benutzen.
- Der Key wird nicht beim Speichern beim Anbieter geprüft. Ob er gilt, zeigt sich bei der Nutzung (Key-Reihenfolge, F9).
