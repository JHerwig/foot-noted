# ADR 0007: Keine Subscription-Nutzung, zusätzlicher Free-Tier-Provider

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

Der Prototyp-Test hat gezeigt, dass die Providerplanung einen API-Key mit Guthaben voraussetzt. Für das Projekt gibt es kein API-Budget, vorhanden ist eine Claude Subscription des Betreibers. Testuser sollen foot-noted trotzdem mit eigenen Fragen ausprobieren können.

Anthropic erlaubt Drittanwendungen ohne vorherige Genehmigung nicht, einen Claude.ai-Login anzubieten, Requests im Namen ihrer User über Free-, Pro- oder Max-Credentials zu routen oder deren Tokens anzunehmen und zu speichern ([Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). Die [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) untersagen zudem, die eigenen Account-Credentials mit anderen zu teilen.

## Alternativen

- **Subscription des Betreibers für Testuser.** Der Server ruft Claude über das Agent SDK mit dem OAuth-Token des Betreibers auf. Keine zusätzlichen Kosten und keine Einrichtung für Testuser, verstößt aber gegen die Bedingungen und riskiert die Sperrung des Accounts. Testuser würden außerdem die Plan-Limits des Betreibers verbrauchen.
- **Eigene Subscription der User, in foot-noted hinterlegt** (Login oder Token-Feld). Keine Inferenzkosten für den Betreiber, aber foot-noted müsste fremde Tokens annehmen und Requests darüber routen. Das ist ebenfalls untersagt.
- **Eigene Subscription der User über einen Connector.** foot-noted stellt einen Remote MCP Server bereit, den User in ihrem Claude hinzufügen. foot-noted sieht kein Subscription-Token. Es braucht aber OAuth für den Connector, MCP-Tools mit Ownership-Prüfung und einen Claude-Account pro Testuser, und gefragt wird in Claude statt in foot-noted. Der Chat in der App müsste zusätzlich gebaut werden.
- **Self-Hosting mit dem eigenen Claude Code der User.** Jeder User betreibt foot-noted lokal. Rechtlich weniger eindeutig, hoher Aufwand für Testuser und unvereinbar mit dem Ziel einer deployten Web-App.
- **Nur eigener API-Key der User.** Kein zusätzlicher Bau, aber ohne kostenpflichtigen Key können Testuser nur das Demo-Notebook ansehen.
- **Zusätzlicher Provider mit Free Tier.** Der Betreiber hinterlegt den Key eines Providers mit kostenlosem Kontingent. Keine Kosten und keine Einrichtung für Testuser, dafür ein zweiter Adapter, knappe Rate Limits und je nach Provider die Nutzung der Inhalte zum Training.

## Entscheidung

Für diesen Test wird keine Subscription verwendet, weder die des Betreibers noch die der User. Stattdessen wird zusätzlich ein Provider mit Free Tier eingebaut.

Welcher Provider und welches Modell es werden, ist nicht Teil dieser Entscheidung.

## Konsequenzen

- Testuser können eigene Fragen stellen, ohne Account oder Guthaben bei einem KI-Anbieter.
- Mindestens ein zweiter Provider wird funktional. Die bisherige Festlegung „Funktional ist nur Claude“ (F9) und die Einordnung mehrerer Provider als Feature Preview (F10) müssen angepasst werden.
- Der Free-Tier-Provider muss strukturierten Output liefern, wie ihn [ADR 0002](0002-generated-answers-with-citations.md) voraussetzt. Die Antwortqualität ist mit den Evals pro Provider zu prüfen.
- Die Rate Limits des Free Tiers gelten für alle User des Betreiber-Keys gemeinsam. Token-Topf und Fehlermeldungen müssen das berücksichtigen.
- Vor der Providerwahl ist zu prüfen, ob Inhalte zum Training verwendet werden und ob der Free Tier für User in der EU genutzt werden darf. Falls Inhalte verwendet werden, muss die UI vor dem Upload darauf hinweisen.
- Der Connector-Weg bleibt eine Option für später. Er bekäme ein eigenes ADR.
