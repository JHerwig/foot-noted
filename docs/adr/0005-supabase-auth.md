# ADR 0005: Supabase Auth für die Authentifizierung

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

User registrieren sich und loggen sich mit Benutzername und Passwort ein, eine E-Mail-Adresse ist optional. Jeder User darf nur auf seine eigenen Daten zugreifen. Die Datenbank ist Postgres auf Supabase, das eine eigene Authentifizierung und Row Level Security (RLS) mitbringt.

## Alternativen

- **Better Auth auf Supabase Postgres.** Unterstützt Benutzernamen und Argon2id ohne Workarounds. Die User-Identität müsste von unserem Code in die Datenbank gereicht werden, damit RLS funktioniert, und ein Fehler dort kann Daten zwischen Usern leaken.
- **Selbst gebaute Sessions mit einer Argon2id-Library.** Volle Kontrolle, aber der sicherheitskritischste Code wäre unser eigener.
- **Supabase Auth.** Sessions, Token-Rotation und Passwort-Hashing werden mitgeliefert, und RLS funktioniert nativ über `auth.uid()`. Es ist E-Mail-basiert, hasht mit bcrypt und exponiert eine öffentliche API.

## Entscheidung

Die Authentifizierung läuft über Supabase Auth.

- Die Login-Kennung ist eine synthetische Adresse, abgeleitet vom Benutzernamen: `<username>@users.invalid`. Sie wird nie angezeigt und erhält nie Mails. Die optionale echte E-Mail-Adresse liegt in der Profiltabelle.
- Passwörter werden mit bcrypt gehasht, wie von Supabase Auth implementiert. Das ersetzt die Argon2id-Anforderung. Die Projektregeln erlauben bcrypt, wo der Stack Argon2id nicht zulässt.
- Public Signup ist deaktiviert. Das schließt nur den Signup-Endpunkt von Supabase (`/auth/v1/signup`). Die Registrierung auf der Webseite bleibt offen: Unser Server prüft Account-Limit, Rate Limit und Input und legt den Account dann über die Admin-API an, die von der Einstellung nicht betroffen ist.
- Ownership wird in den Use Cases geprüft, mit RLS als zweiter Schicht.

## Konsequenzen

- Wenig selbst gebauter sicherheitskritischer Code.
- Benutzernamen müssen normalisiert und auf Zeichen beschränkt werden, die im Local Part einer E-Mail-Adresse gültig sind.
- bcrypt nutzt nur die ersten 72 Bytes eines Passworts. Die Passwortvalidierung muss das berücksichtigen.
- Der Service Role Key umgeht RLS und darf nie den Client erreichen.
- Eine direkte Datenbankverbindung, zum Beispiel über Drizzle, umgeht RLS, sofern Rolle und Claims nicht für die Transaktion gesetzt werden.
- `user_metadata` ist vom User editierbar und darf nicht für Autorisierung verwendet werden.
- Die Supabase Auth API bleibt an unserer App vorbei erreichbar. Die daraus entstehenden Risiken behandelt [ADR 0006](0006-enforce-invariants-in-the-database.md).
