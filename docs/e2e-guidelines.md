# E2E-Richtlinien

Regeln dafür, wie E2E-Tests angelegt werden. Auslöser ist die Analyse in #211, die Entscheidung für eine Komponentenebene steht in [ADR 0014](adr/0014-component-tests-with-vitest-browser-mode.md). Die Regeln gelten für **neue** E2E-Tests. Bestehende Tests behandelt #214.

Regeln, die erst durch Code oder CI wirken, sind als **Ziel** markiert und mit ihrem Issue verlinkt. Bis dahin gelten sie als Absicht, nicht als erfüllt.

## Ebene wählen

| Prüfgegenstand | Ebene |
| --- | --- |
| Reine Logik, Abbildung Grund → Text, Validierungsregeln | Unit |
| Use Cases, Repositories, RLS, Autorisierung, Limits, Kontingente | Integration |
| Darstellung und Interaktion einer einzelnen Komponente | Komponente (`*.browser.test.tsx`, `pnpm test:components`) |
| Nutzerpfad über mehrere Schichten, Browser-Verhalten (Cookies, Reload, Drag-and-drop, Dateidialog), Zusammenspiel von UI und Server | E2E |
| Browser-Geometrie einer einzelnen Komponente (Touch-Targets, Umbrüche, Overlap) | Komponente |
| Geometrie, die vom Zusammenspiel mehrerer Komponenten oder vom Viewport der ganzen Seite abhängt | E2E |

- E2E prüft einen Nutzerpfad, keine Einzelregel.
- Eine Regel mit mehreren Fällen wird auf der günstigeren Ebene vollständig getestet. Im E2E-Test läuft davon ein repräsentativer Fall.
- Parameterschleifen über dieselbe UI mit anderem Text gehören nicht in E2E.
- Autorisierung wird primär als Integrationstest gegen echte RLS geprüft, im E2E-Test höchstens ein Fall pro Ressourcentyp.
- Server Components sind nicht als Komponente testbar und bleiben E2E.

## Viewport

- Standard ist nur das Projekt `desktop`. Zusätzlich auf `mobile` läuft ein Test, wenn er Responsive-Verhalten prüft: anderes Layout oder andere Bedienelemente auf kleinen Viewports (Sheets, Navigation), Touch-Targets, Geräte-Eingaben. Formular-, Session- und Dialoglogik zählt nicht dazu.
- Der Hauptpfad läuft auf beiden Viewports.
- Die manuelle Prüfung „Auf Mobile geprüft“ aus der Definition of Done bleibt unverändert und wird durch diese Regel nicht ersetzt.
- Specs, die das eine geteilte Demo-Notebook der Datenbank anlegen, stehen in `SINGLETON_SPECS` und laufen allein, nacheinander und nur auf Desktop in je einem Projekt `singleton-N` nach allen anderen. Sonst sieht jeder Admin einer parallelen Spec das Demo (#258).
- Die Zuordnung steht zentral in `playwright.config.ts`, nicht in `test.skip(isMobile)` in den Tests: `DESKTOP_ONLY_SPECS` für ganze Spec-Dateien (#223) und `DESKTOP_ONLY_CASES` für einzelne Fälle gemischter Specs, nach dem Anfang ihres Titels (#214). Ein neuer Fall ohne Eintrag läuft auf beiden Projekten, bis er begründet eingetragen wird.

## Aufbau und Stabilität

- Jeder Test ist unabhängig, legt seine Daten selbst an (eigener Nutzer) und räumt sie auf. So bleibt Parallelität sicher, und nutzerbezogene Werte (Kontingent, fremde Quellen) bleiben prüfbar.
- Vorbedingungen entstehen über Admin-Client oder API, nicht über UI-Schritte.
- Der Login des Test-Nutzers läuft ohne Formular (`signInWithoutForm` in `e2e/support/session.ts`: Session-Injektion pro Test mit eigenem Nutzer, #222). Nur die Login-Specs loggen sich über die UI ein. Ein geteilter Login pro Worker (`storageState`) ist ausgeschlossen, weil er die Nutzer-Isolation aufweicht.
- Keine festen Pausen, kein `networkidle` in neuen Tests. Gewartet wird auf sichtbaren Zustand.
- Selektoren über Rolle, Label oder Text. CSS-Selektoren und `first()` nur mit Begründung.
- Gemeinsame Helfer (Login, Nutzer, Notebook, Quelle) liegen in `e2e/support/` und werden nicht pro Spec neu geschrieben.
- Künstliche Verzögerungen (z. B. `LLM_FAKE_DELAY_MS`) gelten nur für Specs, die den Fortschritt prüfen.
- Instabile Tests werden nicht mit Retries überdeckt. Ein instabiler Test wird sofort mit einem Issue behoben.
- Neue Specs werden pro Feature gebündelt, nicht pro Issue.
- Die Suite läuft nur gegen eine lokale Datenbank. `pnpm test:e2e` nutzt immer die lokale Supabase und startet sie bei Bedarf ([ADR 0015](adr/0015-tests-always-use-the-local-database.md)).

## Budget und Nachvollziehbarkeit

- **Ziel (Durchsetzung noch offen):** Der Schritt `pnpm test:e2e` (Build und Tests) im E2E-Job bleibt unter 3 Minuten (laut #211 2,6 min, nach #218 etwa 126 bis 167 s). Wird das überschritten, wird vor neuen Tests aufgeräumt.
- **Ziel:** Die Dauer pro Spec erscheint in der Job-Summary der CI.
- Neue E2E-Tests nennen im PR in einem Satz, warum der Fall nicht auf einer günstigeren Ebene läuft.
