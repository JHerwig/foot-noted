# ADR 0017: Ein Admin ist vorgesehen, Randfälle mit mehreren Admins sind ausgenommen

- **Status:** Accepted
- **Datum:** 2026-12-21

## Kontext

[ADR 0016](0016-admin-crafted-demo-instead-of-generated.md) lässt alle Admins das geteilte Demo-Notebook bearbeiten. Daraus ergeben sich Randfälle, sobald es mehrere Admins gibt (#273). Der Admin-Account entsteht beim Seeding aus den Credentials der `.env` (F1), eine Rollenänderung gibt es in der App nicht.

## Alternativen

- **Die Randfälle jetzt vollständig klären und umsetzen.** Verworfen, weil mehrere Admins nicht vorgesehen sind.

## Entscheidung

Theoretisch kann es mehrere Admins geben, vorgesehen ist es aktuell nicht. Die Randfälle zum geteilten Demo-Notebook sind noch zu klären, liegen aber außerhalb des aktuellen Funktionsumfangs.

Offene Fragen, die aktuell ignoriert werden:

- **Speicherplatz:** Welche Meldung sieht ein Admin, der nicht der Besitzer ist, wenn dessen Kontingent beim Upload nicht reicht, und erfährt der Besitzer davon? Was zeigt die Quellen-Spalte einem fremden Admin an? Was geschieht mit dem Speicher, wenn der Besitzer gelöscht wird oder kein Admin mehr ist?
- **Sichtbarkeit nach dem Entziehen des Flags:** Was geschieht, wenn ein anderer Admin als der Besitzer das Flag nimmt? Der Besitzer erhält ein Notebook samt Quellen und Verlauf mit Größe gegen sein Kontingent, ohne es zu bemerken. Der andere Admin verliert seine Uploads und Fragen darin.
- **Tausch des Demos:** Wem gehört das alte Demo danach, und sieht der Besitzer einen Hinweis?
- **Laufende Aktionen:** Was gelingt oder scheitert, wenn ein anderer Admin im Moment des Entziehens hochlädt, verarbeiten lässt oder fragt?

## Konsequenzen

- Mit einem Admin ist dieser immer der Besitzer des geteilten Demos. Die offenen Fragen treten dann nicht auf.
- Legt jemand außerhalb der App weitere Admins an, etwa in der Datenbank, gelten die offenen Fragen. Das Verhalten ist für diesen Fall nicht festgelegt und nicht getestet.
- Das Thema wird mit #273 bzw. mit der Rollenverwaltung (#176) wieder aufgenommen. Eine geänderte Entscheidung bekommt ein neues ADR.
