# ADR 0008: Hosting auf Vercel und Supabase Cloud

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

foot-noted ist eine Next.js-App ([ADR 0004](0004-nextjs-without-nestjs.md)) mit Postgres und Auth bei Supabase ([ADR 0005](0005-supabase-auth.md)). Die App braucht ein öffentliches Deployment, Uploads bis 20 MB und PDF-Verarbeitung mit Zeit- und Speicherlimit. Es gibt kein Team für den Betrieb.

## Alternativen

- **VPS mit Docker Compose** (z. B. Hetzner). Volle Kontrolle über Prozesse, Limits und Dateisystem. Server, Updates, TLS und Deployment müssen selbst betrieben werden.
- **Railway oder Fly.io.** Lang laufende Prozesse und Worker ohne eigenen Server. Eine weitere Plattform mit laufenden Kosten, für die es keinen Bedarf gibt, solange das Parsing in einer Function läuft.
- **Vercel und Supabase Cloud.** Kaum Betrieb, Preview-Deployments, kostenlose Tarife für den Anfang. Vercel begrenzt Request-Bodies auf 4,5 MB und die Laufzeit von Functions.

## Entscheidung

Die App läuft auf Vercel (Region `fra1`), Datenbank, Auth und Dateien bei Supabase Cloud (Region `eu-central-1`).

- Uploads gehen per Signed URL direkt in Supabase Storage und nicht durch eine Function.
- Functions verbinden sich über den Transaction Pooler mit Postgres. Er unterstützt keine Prepared Statements, der DB-Client wird entsprechend konfiguriert.
- PDF-Verarbeitung läuft in einer Vercel Function, siehe [ADR 0009](0009-pdf-processing-stack.md). Es gibt keinen separaten Worker-Server.

## Konsequenzen

- Die kritischen Punkte wurden vorab in einem [Prototyp](https://github.com/JHerwig/foot-noted-prototype) auf dieser Infrastruktur geprüft: Upload von 20 MB per Signed URL und Parsing von 300 Seiten in 2,2 s.
- Laufzeit- und Speichergrenzen von Vercel sind eine harte Grenze für neue Features mit langer Verarbeitung, z. B. Texterkennung für Scans.
- Das lokale Dateisystem einer Function ist flüchtig. Persistente Daten liegen ausschließlich bei Supabase.
- Zustand im Arbeitsspeicher wird nicht zwischen Instanzen geteilt, z. B. Zähler für Rate Limiting.
- Ein Supabase-Projekt im Free Plan wird bei Inaktivität pausiert. Vor der Abgabe ist zu klären, wie das Deployment erreichbar bleibt.
