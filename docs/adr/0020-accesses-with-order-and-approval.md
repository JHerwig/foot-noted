# ADR 0020: Zugänge mit eigener Reihenfolge und Freigabe pro Zugang

- **Status:** Accepted
- **Datum:** 2026-12-21
- **Supersedes:** [ADR 0011](0011-free-tier-cloudflare-with-groq-fallback.md)

## Kontext

[ADR 0011](0011-free-tier-cloudflare-with-groq-fallback.md) macht Cloudflare und Groq zu einem einzigen Agenten des Betreibers mit festem Fallback. Der Key des Betreibers ist dort ein Wert aus der Umgebung, die Freigabe gilt für alles zusammen. Im Test von #95 hat sich das als zu starr erwiesen: Wer keinen Free Tier nutzen will oder darf, kann ihn nicht abwählen. Der Admin kann nicht trennen, was für alle gilt und was nur freigegebene User nutzen. Und der Admin hat bereits einen eigenen Claude-Key, den er mit freigegebenen Usern teilen könnte, ohne ihn in die Umgebung zu legen.

## Alternativen

- **Fallback von ADR 0011 behalten.** Kein Umbau, aber der User kann weder die Reihenfolge noch einzelne Zugänge steuern.
- **Eine globale Reihenfolge des Admins für alle.** Einfach, aber der User kann nicht auf seinen eigenen Key vorziehen oder Groq abwählen.
- **Freigabe pro User und Zugang.** Feinste Steuerung, aber eine Matrix im Admin-Screen und mehr Schema, für ein Testprojekt mit wenigen Usern zu viel.
- **Betreiber-Key aus der Umgebung beibehalten.** Ein Secret mehr, und der Key des Admins bliebe ungenutzt.

## Entscheidung

Es gibt vier getrennte Zugänge: der eigene Claude-Key des Users, der Betreiber-Key, Cloudflare und Groq.

- **Betreiber-Key** ist der gespeicherte Claude-Key des Admins. Er steht nur zur Verfügung, solange der Admin einen Key gespeichert hat. Ein Wert aus der Umgebung ist es nicht mehr.
- **Freigabe.** Der Admin stellt pro geteiltem Zugang (Betreiber-Key, Cloudflare, Groq) ein, ob er „für alle“ gilt oder „nur per User-Freigabe“. Voreinstellung: Cloudflare und Groq für alle, der Betreiber-Key per Freigabe. Ein Flag pro User (`profiles.operator_key_approved`) gibt ihm alle Zugänge frei, die „nur per User-Freigabe“ sind. Der Admin darf immer. Entzug und Einschränkung wirken sofort, weil bei jeder Frage neu entschieden wird.
- **Reihenfolge.** Jeder User sortiert seine Zugänge und kann einzelne abwählen. Die Reihenfolge ersetzt den festen Fallback: Bei Limit, Timeout oder Ausfall wird der nächste aktive Zugang versucht. Ein abgelehnter Key oder fehlendes Guthaben stoppt die Kette, weil der Fehler beim User liegt.
- **Voreinstellung.** Wer nie gewählt hat, bekommt die Reihenfolge des Admins. Es gibt keine eigene globale Voreinstellung.
- **Token-Topf** (F9) gilt nur für den Betreiber-Key.
- Die Entscheidung von ADR 0011 für `gpt-oss-120b` und gegen Alternativen bleibt gültig, nur der Ablauf zwischen Cloudflare und Groq ändert sich.

## Konsequenzen

- ADR 0011 bekommt nur den Status „Superseded by 0020“.
- Gespeichert wird nichts, was Zugang gibt: Die Wahl des Users ordnet nur. Was er nutzen darf, wird bei jeder Frage serverseitig aus Einstellung, Freigabe und Rolle bestimmt. Lässt sich das nicht lesen, wird kein geteilter Zugang verwendet.
- `access_settings` und `access_preferences` liegen hinter Row Level Security ([ADR 0006](0006-enforce-invariants-in-the-database.md)). Die Einstellung ändern nur Admins.
- Mit einem Admin ([ADR 0017](0017-one-admin-assumed-for-the-shared-demo.md)) ist der Betreiber-Key eindeutig. Gäbe es mehrere, bräuchte es eine Regel, wessen Key gilt.
- Der alte Fallback-Code (`providerFor`, `withFallback`) und seine Tests entfallen. Das Löschen der Tests wartet auf die Genehmigung in #288.
- [ADR 0007](0007-no-subscription-usage-free-tier-provider.md) bleibt unberührt: Es wird weiter keine Subscription verwendet. Seine Formulierung „Key des Betreibers“ meint den Free Tier und gilt jetzt für Cloudflare und Groq getrennt.
- Die Agentenauswahl (#98) wird nach diesem Umbau neu gebaut und in F9 danach beschrieben.
