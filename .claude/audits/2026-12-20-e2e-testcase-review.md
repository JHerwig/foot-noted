# E2E-Testcases: Bewertung nach den neuen Regeln (Issue #214)

Stand: 2026-12-20, Basis `main` @ f72f207. **Vorschlag zur Freigabe.** Es wurde kein Testcase geändert.

Maßstab sind [docs/e2e-guidelines.md](../../docs/e2e-guidelines.md) und [ADR 0014](../../docs/adr/0014-component-tests-with-vitest-browser-mode.md). Umfang: die Specs auf `main`. Specs aus dem offenen PR-Stack (#137 bis #154) und `notebooks.spec.ts:55` (#143) sind ausgenommen.

## Legende

| Kürzel | Bedeutung |
| --- | --- |
| **B** | Behalten auf `desktop` und `mobile` (Responsive-Bezug oder Hauptpfad) |
| **D** | Behalten, nur `desktop` |
| **V-K** | Auf Komponentenebene verlagern. Der Ersatz wird zuerst geschrieben, dann der E2E-Testcase entfernt |
| **V-U** | Auf Unit-/Integrationsebene verlagern. Ersatz ist **vorhanden** (genannt) oder wird zuerst geschrieben |
| **E** | Entfernen, weil derselbe Fall schon an anderer Stelle geprüft wird (genannt) |
| **(neu)** | Ersatz existiert noch nicht |

Alle Entscheidungen außer **B** und **D** ändern oder löschen einen bestehenden Testcase und brauchen das Label `test-change-approved` am jeweiligen PR.

## Technische Folge für die Umsetzung von „D“

`DESKTOP_ONLY_SPECS` in `playwright.config.ts` gilt pro Datei. Ein einzelner Testcase kann nur dann „nur Desktop“ sein, wenn er in eine eigene Spec-Datei wandert, oder die Regel `test.skip(isMobile)` wird zugelassen (die Richtlinie lehnt sie ab). Verschieben von Testcases zwischen Dateien zählt für den Guard als Löschen plus Neuanlage. Dort, wo eine Datei gemischt ist, steht deshalb unten „Spec teilen“.

## 1. Die Tabelle

### Sicherheit, Sitzung und Konto

| Spec: Testcase | Entscheidung | Begründung / Ersatz |
| --- | --- | --- |
| smoke: opening the app … | B | 0,4 s, Rauchtest |
| admin-access: admin sees user screen | B | Navigation unterscheidet sich zwischen Sidebar und Mehr-Sheet |
| admin-access: ordinary user neither sees … | B | wie oben; die serverseitige Prüfung deckt `profiles-rls.integration.test.ts` |
| auth: protected page without session → login | D | serverseitig, viewportunabhängig |
| auth: empty and whitespace-only input | D | Regel liegt in `authenticate.test.ts`, E2E prüft nur die Anzeige am Feld |
| auth: non-empty input signs in, survives reload | D | Session und Cookie sind viewportunabhängig |
| auth: session cookie is HttpOnly | D | Browserverhalten, Cookie-Optionen zusätzlich in `session-cookies.test.ts` |
| auth: after logout protected pages not reachable | B | Logout liegt auf Mobile im Mehr-Sheet |
| login: right credentials sign in | D | Hauptpfad-Schritt, viewportunabhängig |
| login: wrong password and unknown user same answer | D | Regel in `authenticate.test.ts` und `supabase-authenticator.integration.test.ts`, E2E prüft Anzeige |
| login: username stays, password does not | D | reines Formularverhalten |
| login: replayed login from foreign origin rejected | D (Prüfung V-U offen) | Origin-Check liegt serverseitig. Ein Integrationstest wäre günstiger, setzt aber einen Route-Handler-Test voraus, den es noch nicht gibt |
| register (alle 5) | D, bereits umgesetzt (#225) | Formularlogik |
| delete-account (alle) | D, bereits umgesetzt (#225) | Dialog und Formularlogik |
| field-requirements (alle) | D, bereits umgesetzt (#225) | Hover-Test ist schon Desktop-only |
| profile: e-mail saved, changed, removed | D | Formularlogik, `supabase-profile.integration.test.ts` deckt Server |
| profile: password changes only with current password | D | Regel in `change-password.test.ts` |
| profile: protected account cannot change credentials | B | Tap auf `aria-disabled`-Button und Tooltip sind Mobile-Pfade |
| profile: verification and reset visible but not available | B | wie oben |
| Spec teilen | – | `profile.spec.ts` in zwei Dateien (Formulare D, deaktivierte Buttons B) |

### Theme, Navigation und Layout der Seite

| Spec: Testcase | Entscheidung | Begründung / Ersatz |
| --- | --- | --- |
| theme: follows light and dark system setting (2) | D | viewportunabhängig |
| theme: manual choice survives reload | D | wie oben |
| theme: follows a change of system setting | D | wie oben |
| theme: switched from the sheet on mobile | B (nur Mobile, besteht) | Sheet nur auf Mobile |
| more-sheet (alle 4) | B (nur Mobile, besteht) | Geometrie des Sheets im Seitenkontext |
| navigation: targets reachable, active page marked | B | Sidebar gegen Sheet |
| navigation: sources column on desktop, sheet on mobile | B | Layoutwechsel |
| navigation: page never scrolls horizontally | B | Viewport der ganzen Seite |

### Notebooks

| Spec: Testcase | Entscheidung | Begründung / Ersatz |
| --- | --- | --- |
| notebooks: empty state, create, newest first | D | Hauptpfad-Schritt, viewportunabhängig |
| notebooks: invalid name explained, nothing created | D | Regel in `notebook-name.test.ts`. „Nichts angelegt“ braucht den Server, bleibt E2E |
| notebooks: notebook opens by its card, strangers find nothing | B | Öffnen per Tap auf Mobile. Fremde Notebooks zusätzlich in `supabase-notebook-repository.integration.test.ts` |
| notebooks: something that is not an id is not found | D | serverseitig |
| notebooks: card shows source count | E | Ersatz vorhanden: `notebook-card.browser.test.tsx` „shows the counts and the storage …“. Zählung gegen die DB in `supabase-notebook-repository.integration.test.ts` |
| notebooks: card shows storage of its sources | E | wie oben, dazu `notebook-storage-share.test.ts` |
| notebook-rename: renamed, card shows new name | D | Dialog und Server |
| notebook-rename: invalid name explained, old stays | E | Ersatz vorhanden: `notebook-card.browser.test.tsx` „shows the error that the rename action returns“, Regel in `rename-notebook.test.ts` |
| notebook-rename: cancelling renames nothing | D | Dialoglogik |
| notebook-rename: button is comfortable touch target | V-K (neu) | Geometrie einer einzelnen Komponente, analog zum Touch-Target-Test in `source-card.browser.test.tsx` |
| notebook-delete: confirmed deletion, last one → empty state | D | Dialog und Server |
| notebook-delete: cancel or Esc deletes nothing | D | Dialoglogik (für die Quellenkarte schon als Komponententest vorhanden, für das Notebook neu möglich) |
| notebook-delete: only the chosen notebook deleted | D | Server |
| notebook-delete: button is comfortable touch target | V-K (neu) | wie bei rename |

### Quellen: Anzeige, Fehler, Upload

| Spec: Testcase | Entscheidung | Begründung / Ersatz |
| --- | --- | --- |
| sources-list: no sources says so | V-K (neu) | reiner Empty State der Liste |
| sources-list: name, status, page count, date | E | Ersatz vorhanden: `source-display.test.ts`, `source-display-pages.test.ts`, `source-status.test.ts`, `source-card.browser.test.tsx` „shows the size and the pages …“ |
| sources-list: date explains where it comes from | E | Ersatz vorhanden: `source-display.test.ts` (XMP, Info, Zeitzone) |
| sources-list: source without date shows none | E | Ersatz vorhanden: `source-display.test.ts` „shows no date when there is none“ |
| sources-list: failed source names reason and next step | E | Ersatz vorhanden: `source-display.test.ts` „has a message with a next step for every reason“ |
| sources-list: status change appears without reload | B → D | Realtime/Polling über mehrere Schichten, viewportunabhängig |
| sources-list: sources of another user never shown | D | Autorisierung. Ersatz vorhanden: `supabase-sources.integration.test.ts`. Ein E2E-Fall pro Ressourcentyp bleibt |
| sources-list: failed source processed again with retry | D | Nutzerpfad über Server |
| sources-list: only a failed source offers a retry | E | Ersatz vorhanden: `failure-retryable.test.ts`, `retry-source.test.ts`, `retry-message.test.ts` |
| sources-list: many sources scroll inside the sheet (nur Mobile) | B (besteht) | Viewport der ganzen Seite |
| sources-failures: Schleife über 6 Fehlergründe | V-U → E | `source-display.test.ts` prüft Grund → Meldung bereits für jeden Grund. E2E bleibt als **ein** repräsentativer Fall (z. B. `corrupt`), die anderen 5 Läufe entfallen |
| sources-failures: mixed PDF called incomplete, names pages | V-K (neu) | Anzeige, Regel in `source-status-incomplete.test.ts` |
| sources-failures: source with text on every page shows no badge | E | Ersatz vorhanden: `source-status-badge-shown.test.ts` |
| sources-upload: PDF uploaded and appears | D | Hauptpfad-Schritt (Mobile deckt später #93 ab) |
| sources-upload: non-PDF rejected whatever it is called | V-U | Ersatz vorhanden: `upload-source.test.ts` „rejects content that is not a PDF …“. E2E entfällt, ein Upload-Fehlerfall bleibt über `sources-multi-upload` |
| sources-upload: file above size limit refused, limit named | V-U | Ersatz vorhanden: `upload-source.test.ts` (Limit), `upload-messages.test.ts` (Text) |
| sources-upload: used-up storage refuses and says what is missing | V-U | Ersatz vorhanden: `upload-source.test.ts` „reports an exceeded storage quota …“, `storage-quota.test.ts`, `upload-messages.test.ts` |
| sources-upload: used storage shown, grows with upload | D | Zusammenspiel von Upload und Anzeige |
| sources-upload: storage counted over all notebooks | V-U | Ersatz vorhanden: `storage-usage.test.ts`, `supabase-source-size-reader.integration.test.ts` |
| sources-upload: upload hint about training shown | V-K (neu) | statischer Text |
| sources-upload: every source shows its storage | E | Ersatz vorhanden: `source-card.browser.test.tsx` „shows the size and the pages …“, `source-sizes.test.ts` |
| sources-multi-upload: several PDFs each become a source | D | Nutzerpfad |
| sources-multi-upload: non-PDF is named, others uploaded | D | Zusammenspiel von Queue und Server |
| sources-multi-upload: full storage stops selection | D | Zusammenspiel; Regel in `upload-queue.test.ts` |
| sources-multi-upload: PDFs dropped on the button (nur Desktop) | D (besteht) | Drag-and-drop |
| sources-multi-upload: drop state ends when drag leaves | D (besteht) | wie oben |
| sources-multi-upload: dragged text does not change the button | D (besteht) | wie oben |
| sources-multi-upload: button opens file dialog | B | Dateidialog auf Mobile |
| sources-multi-upload: button counts files that are through | D | Fortschrittsanzeige, viewportunabhängig |
| sources-delete: cancelling and Esc delete nothing | E | Ersatz vorhanden: `source-card.browser.test.tsx` „closes the delete dialog with Esc without deleting“. Das Abbrechen ist neu im Komponententest zu ergänzen |
| sources-delete: confirmed deletion removes source, file, text | D | Server und Storage. Ersatz für die Datenseite in `supabase-delete.integration.test.ts` |
| sources-delete: deleting a notebook leaves no file in bucket | V-U | Ersatz vorhanden: `supabase-notebook-delete.integration.test.ts`, `notebook-files.test.ts` |
| sources-notebook-storage: notebook shows only its own storage | V-U | Ersatz vorhanden: `notebook-storage-share.test.ts`, `supabase-notebook-storage-usage.integration.test.ts` |
| sources-notebook-storage: other users' notebooks do not change it | V-U | wie oben, Integrationstest gegen echte RLS |
| sources-edit-mode: mobile button count badge / zero (2) | B (nur Mobile, besteht) | Badge am Mobile-Button |
| sources-edit-mode: mobile sheet is in edit mode, no switch | B (nur Mobile, besteht) | Sheet |
| sources-edit-mode: header count, starts in view mode | D (besteht) | Spalte nur auf Desktop |
| sources-edit-mode: notebook without sources starts in edit mode | D (besteht) | wie oben |
| sources-edit-mode: switch keyboard operable, toggles without reload | D (besteht) | wie oben |
| sources-edit-mode: edit mode groups into ready and failed | E | Ersatz vorhanden: `source-groups.test.ts` |
| sources-edit-mode: a group without sources not shown | E | Ersatz vorhanden: `source-groups.test.ts` „returns two empty groups …“ |
| sources-edit-mode: view mode one list, hides failed | E | Ersatz vorhanden: `source-groups.test.ts` „hides failed sources …“ |
| sources-edit-mode: view mode only failed shows empty state | E | Ersatz vorhanden: `source-groups.test.ts` „returns nothing when only failed sources exist“ |
| sources-edit-mode: many sources scroll inside the column | D (besteht) | Viewport der Seite |
| sources-card-layout: long name wraps, delete button top right | V-K | Geometrie einer einzelnen Karte, `source-card.browser.test.tsx` ist die Grundlage |
| sources-card-layout: delete button touch target ≥ 44 px | E | Ersatz vorhanden: `source-card.browser.test.tsx` „reaches at least 44 px …“ |
| sources-card-layout: third line set smaller | V-K (neu) | einzelne Karte |
| sources-card-layout: column grows with viewport (nur Desktop) | D (besteht) | hängt am Viewport der Seite |
| sources-card-layout: at maximum width badge, retry, size in one line (nur Desktop) | D (besteht) | wie oben |
| sources-card-layout: retry touch target without reaching into badge | V-K (neu) | einzelne Karte |
| sources-card-layout: retry button does not take taps from delete | V-K (neu) | einzelne Karte |

### Suche (Chat)

| Spec: Testcase | Entscheidung | Begründung / Ersatz |
| --- | --- | --- |
| chat-search: every source shows progress, then its result | D | Hauptpfad-Schritt, `LLM_FAKE_DELAY_MS` |
| chat-search: processing source named and not searched | D | Zusammenspiel von Server und Anzeige |
| chat-search: notebook without sources cannot ask | V-K (neu) | Empty State; Regel in `search-notebook.test.ts` |
| chat-search: question without words refused with hint | V-U | Ersatz vorhanden: `search-query.test.ts`, `search-messages.test.ts` |
| chat-search-groups: hits open, errors closed, sources without passage left out | E | Ersatz vorhanden: `search-groups.test.ts` (Aufteilung). Öffnen/Schließen der Abschnitte bleibt in einem E2E-Fall |
| chat-search-groups: errors open on click and name what happened | D | Zusammenspiel; Texte in `search-messages.test.ts` |
| chat-search-groups: failed source takes no part in search | D | Server |
| chat-search-groups: notebook with only failed sources cannot ask | E | Ersatz vorhanden: `search-groups.test.ts` „is false when every source …“ |
| chat-search-groups: section operable with keyboard | V-K (neu) | Interaktion einer einzelnen Komponente |
| chat-search-groups: heading touch target ≥ 44 px | V-K (neu) | Geometrie einer einzelnen Komponente |
| chat-search-groups: hint replaces sections without hit and error | E | Ersatz vorhanden: `search-groups.test.ts` „is false when every source has no matching passage“ |

## 2. Zusammenfassung

Gezählt sind Tabellenzeilen. Eine Zeile ist ein Testcase oder, bei „alle“, eine ganze Spec bzw. eine Schleife.

| Entscheidung | Zeilen |
| --- | --- |
| B (beide Viewports behalten) | 17 |
| D (nur Desktop, einige davon schon umgesetzt) | 46 |
| V-K (Ersatz neu schreiben, dann entfernen) | 12 |
| V-U (Ersatz vorhanden oder neu, dann entfernen) | 9 |
| E (Ersatz bereits vorhanden, entfernen) | 19 |

**Erwartete Wirkung:** Noch nicht beziffert. Die Zahl der entfallenden Testläufe hängt davon ab, welche „E“-Fälle den Abgleich der Assertions bestehen und wie viele „D“-Fälle aus gemischten Specs herausgelöst werden. Die Dauer pro Spec wird laut #214 vor und nach jedem PR gemessen.

## 3. Vorschlag zur Reihenfolge der PRs

1. **E** (Ersatz vorhanden): `sources-edit-mode`, `sources-list`, `chat-search-groups`, `sources-card-layout` (Touch-Target), `sources-failures`, `notebooks` (Karte), `notebook-rename` (ungültiger Name), `sources-delete` (Esc). Kleinster Aufwand, sofortiger Gewinn.
2. **V-U**: `sources-upload` (4 Fälle), `sources-notebook-storage`, `sources-delete` (Bucket), `chat-search` (leere Frage). Vorher je Fall prüfen, dass die genannten Tests wirklich den Fall decken, sonst zuerst den Test schreiben.
3. **V-K**: neue `*.browser.test.tsx` für Empty States, Hinweise und Touch-Targets, danach die E2E-Fälle entfernen.
4. **D**: gemischte Specs teilen (`auth`, `login`, `notebooks`, `profile`, `notebook-*`, `sources-*`), dann in `DESKTOP_ONLY_SPECS` aufnehmen.

## 4. Offene Punkte für die Freigabe

- **E ohne neuen Test:** Bei jedem „E“ habe ich den Ersatz nur über Testnamen identifiziert und nicht jede Assertion einzeln abgeglichen. Ich gleiche jeden Fall vor der Entfernung gegen die Assertions ab und lege Lücken als „V“ an, nicht als „E“.
- **sources-card-layout:** Die Analyse in #211 hielt die Geometrie für nur im echten Browser prüfbar. Mit dem Vitest Browser Mode (ADR 0014) gilt das für einzelne Karten nicht mehr, für das Zusammenspiel mit dem Viewport schon.
- **`sources-list: status change appears without reload`:** Hier ist offen, ob ein Integrationstest den Pfad abdeckt. Ich lasse ihn bis zur Prüfung als E2E stehen.
- **Zielwert:** Ob der Schritt `pnpm test:e2e` damit unter 3 Minuten fällt, zeigt erst die Messung nach den PRs.
