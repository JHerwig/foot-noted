# ADR 0018: API-Keys beim Speichern beim Anbieter prüfen

- **Status:** Accepted
- **Datum:** 2026-12-21

## Kontext

[ADR 0013](0013-encrypt-api-keys-with-an-env-secret.md) nennt als Konsequenz, dass ein Key beim Speichern nicht beim Anbieter geprüft wird. Ob er gilt, zeigt sich erst bei der Nutzung. Im manuellen Test von #95 hat sich das als unpraktisch erwiesen: Ein Tippfehler im Key fällt erst bei der ersten Frage auf, mit einer Meldung weit weg vom Profil. Die Prüfung der Form (`sk-ant-`, Länge, Zeichen) fängt nur grobe Fehler.

## Alternativen

- **Weiter nur die Form prüfen.** Kein zusätzlicher Aufruf beim Speichern, dafür fallen falsche Keys erst bei der Nutzung auf.
- **Immer speichern, aber als ungeprüft kennzeichnen.** Der Nutzer sieht den Fehler später und muss ihn selbst finden.
- **Prüfung beim Anbieter vor dem Speichern.** Ein winziger Aufruf der Messages-API (`max_tokens` 16) mit dem Key.

## Entscheidung

Beim Speichern fragt der Server den Anbieter einmal mit dem Key an. Das Ergebnis:

- **Gültig:** Der Anbieter nimmt den Key an. Ein Key ohne Guthaben (HTTP 400 „credit balance") oder am Rate Limit (429) gilt ebenfalls als gültig, denn der Anbieter kennt ihn.
- **Ungültig:** Der Anbieter lehnt ihn ab (401, 403). Der Key wird nicht gespeichert, der Nutzer sieht eine Warnung. Ein früher gespeicherter Key bleibt unverändert.
- **Nicht prüfbar:** Timeout oder Ausfall des Anbieters. Der Key wird nicht gespeichert, der Nutzer soll es später noch einmal versuchen.

Im Fake-Modus der E2E-Tests (`LLM_PROVIDER=fake`) findet keine Prüfung statt, damit die Tests ohne echte Keys laufen.

## Konsequenzen

- Der Key verlässt den Server beim Speichern einmal Richtung Anbieter, wie bei jeder Nutzung. Er erscheint weder im Ergebnis noch in einer Meldung.
- Das Speichern braucht eine Verbindung zum Anbieter und kostet einen minimalen Aufruf. Ist der Anbieter down, lässt sich kein Key hinterlegen.
- Ein Key, der beim Speichern gültig war, kann später widerrufen werden. Die Prüfung bei der Nutzung bleibt deshalb bestehen.
- Gilt für Claude. Weitere Anbieter brauchen jeweils eine eigene Prüfung hinter demselben Interface (`KeyVerifier`).
