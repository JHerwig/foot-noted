# ADR 0011: Free Tier über Cloudflare Workers AI, Groq als Fallback

- **Status:** Superseded by [ADR 0020](0020-accesses-with-order-and-approval.md)
- **Datum:** 2026-12-17

## Kontext

[ADR 0007](0007-no-subscription-usage-free-tier-provider.md) legt fest, dass Testuser über einen Provider mit Free Tier fragen können, und lässt Provider und Modell offen. Gebraucht werden strukturierter Output ([ADR 0002](0002-generated-answers-with-citations.md)), brauchbares Query-Rewriting ([ADR 0010](0010-full-text-search-with-query-rewriting.md)), Deutsch und eine Nutzung für User in der EU ohne Kosten. Die Wahl wird schon vor M5 gebraucht.

## Alternativen

- **Google Gemini.** Die [Terms](https://ai.google.dev/gemini-api/terms) erlauben für User im EWR nur Paid Services.
- **Mistral.** [Kein kostenloser API-Zugang](https://docs.mistral.ai/deployment/laplateforme/tier/).
- **Cerebras.** Nur ein befristetes Trial-Guthaben mit hinterlegtem Zahlungsmittel.
- **OpenRouter, Free-Modelle.** 50 Requests pro Tag ohne Guthaben, Modelle und deren Umgang mit Daten wechseln.
- **Nur Cloudflare oder nur Groq.** Ein Adapter weniger, aber ein einzelnes, kleines Tageskontingent und kein Ausweichen bei Ausfall. Groq allein verfehlte im Test das Ziel für die Suche.
- **Beide, mit Fallback.** Zwei getrennte Kontingente und dasselbe Modell über eine OpenAI-kompatible API.

## Entscheidung

Der Key des Betreibers nutzt `gpt-oss-120b`, standardmäßig über Cloudflare Workers AI. Ist Cloudflare am Limit, nicht erreichbar oder antwortet nicht rechtzeitig, wird derselbe Request an Groq gestellt.

Für die UI ist das ein einziger Agent. Der Wechsel passiert serverseitig. Er gilt nur zwischen diesen beiden Providern des Betreibers, nie von oder zu einem persönlichen Key eines Users.

## Konsequenzen

- Gemessen am 2026-12-17, je ein Lauf:

  | | Cloudflare | Groq |
  |---|---|---|
  | JSON-Schema eingehalten | 6/6 | 6/6 |
  | Suche mit Query-Rewriting, Top 10 | 18/20 | 16/20 |
  | Rewriting, Median | 2,0 s | 0,7 s |
  | Prompt Injection abgewehrt (1 Fall) | nein | ja |

- Cloudflare garantiert das JSON-Schema nicht. Jede Antwort wird schema-validiert, unabhängig vom Provider.
- Cloudflare folgte im Test einer Injection aus dem Quelltext. Die Antwort hatte kein Zitat und wäre nach ADR 0002 nicht angezeigt worden. Der Fall wird in M5 ein fester Test.
- Das Rewriting ist schwächer als mit Claude Haiku (20/20), vor allem bei Umgangssprache. Der Prompt wird in M5 optimiert und mit den Evals pro Provider gemessen.
- Groq verarbeitet Daten in den USA und erlaubt im Free Tier nur 8.000 Tokens pro Minute. Prompts für den Fallback müssen darunter bleiben. Groqs Services Agreement wird nicht geprüft, weil foot-noted ein Test ist und nie produktiv eingesetzt wird.
- `gpt-oss-120b` ist text-only. Texterkennung für Scans bräuchte ein anderes Modell.
- Free Tiers können sich jederzeit ändern. Provider und Modell sind Konfiguration.
