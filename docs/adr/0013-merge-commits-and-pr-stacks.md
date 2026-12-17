# ADR 0013: Merge per Merge-Commit und Regeln für gestapelte PRs

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

Bisher gilt in der CLAUDE.md „Rebase and merge, ohne Squash". GitHub baut die Commits dabei auf `main` neu auf. Sie bekommen neue SHAs, die Branch-Commits bleiben mit den alten SHAs daneben stehen. Im Graphen gibt es keinen Knoten, der beide Reihen verbindet. Ob ein Branch gemergt wurde, ist nicht ablesbar, und die Rückverfolgung vom Commit auf `main` zum PR-Branch fehlt.

Gearbeitet wird in Stacks: Claude legt pro Issue einen Branch an, ausgehend vom vorherigen Feature-Branch, und öffnet pro Branch einen PR (`main ← A ← B ← C`). Fehlt in einem unteren PR ein Schritt, wurde er bisher per `git merge` in jeden oberen Branch nachgezogen. Das verschachtelt die Historie mit „Merge branch … into …"-Commits.

Die Branch Protection von `main` verlangt eine lineare Historie (`required_linear_history`), siehe `scripts/github-setup.sh`. Sie schließt Merge-Commits aus.

## Alternativen

- **Rebase and merge (bisher).** Lineare Historie, aber neue SHAs auf `main`. Die Zuordnung zum Branch geht verloren, und nach dem Merge eines Stack-Vorgängers müssen alle oberen Branches rebased werden.
- **Squash and merge.** Lineare Historie mit einem Commit pro PR. Die atomaren Commits gehen verloren, und die SHAs des Branches fehlen ebenfalls in `main`. Widerspricht „kleine, atomare Commits".
- **Fast-forward lokal und Push auf `main`.** SHAs bleiben identisch, aber der Weg umgeht den PR und die Branch Protection. Nach der Einrichtung in M0 nicht mehr möglich.
- **Merge-Commit.** Die Branch-Commits stehen unverändert in `main`, der Merge-Commit „Merge pull request #N from …" verbindet sie mit dem PR. Die Historie ist nicht linear, aber lesbar.

## Entscheidung

PRs werden per **Merge-Commit** gemergt. Rebase-Merge und Squash-Merge sind abgeschaltet, `required_linear_history` entfällt. Die Historie von `main` wird weiterhin nie umgeschrieben.

Für gestapelte PRs gilt:

1. Der neue Branch wird vom Stand des Vorgänger-Branches angelegt, der PR zeigt mit der Base auf den Vorgänger.
2. Gemergt wird strikt von unten nach oben. Danach wird die Base des nächsten PRs auf `main` gesetzt. Die Commits des Vorgängers sind darin mit identischen SHAs enthalten, der PR zeigt nur noch die eigenen Commits.
3. Änderungen an einem unteren Branch, auch ein nachträglich eingefügter Schritt, werden per `git rebase --update-refs` über den ganzen Stack gezogen und mit `git push --force-with-lease` veröffentlicht. Der Vorgänger wird nie per `git merge` in einen oberen Branch gemergt.
4. Nach dem Merge eines Vorgängers werden die oberen Branches nicht auf `main` rebased. Das würde ihre SHAs ändern und die Zuordnung zerstören.
5. `--force-with-lease` und `--force` gelten nur für Feature-Branches, nie für `main`.

## Konsequenzen

- Die Historie von `main` enthält Merge-Commits und Verzweigungen. `git branch --merged main` zeigt gemergte Branches zuverlässig, auch wenn der Remote-Branch gelöscht ist.
- Die Branch-Commits behalten ihre SHAs. Ein Stack lässt sich ohne Rebase von unten nach oben mergen.
- Ein Merge außerhalb der Reihenfolge nimmt die Commits des Vorgängers ungeprüft mit. Die Reihenfolge ist Pflicht und muss im PR sichtbar sein.
- Mit „Delete branch on merge" kann GitHub den Folge-PR schließen, wenn dessen Base gelöscht wird. Das ist vor dem ersten nächtlichen Stack an einem Test-Stack zu prüfen.
- `scripts/github-setup.sh` und die Repo-Einstellungen müssen angepasst werden. Das Skript verändert Live-Einstellungen und wird nur nach Rücksprache ausgeführt.
- Dieses ADR ersetzt die Regel „Rebase and merge, ohne Squash" im Abschnitt Git der CLAUDE.md. Es hebt kein früheres ADR auf.
