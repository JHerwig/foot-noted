# ADR 0021: Production deployt aus dem Branch release

- **Status:** Accepted
- **Datum:** 2026-12-22
- **Supersedes:** Production-Teil von [ADR 0012](0012-environments.md)

## Kontext

ADR 0012 sieht Production ab M7 vor, ohne festzulegen, wie Code dorthin kommt. Vercel würde `main` automatisch als Production veröffentlichen. Die Migrationen sollen aber vor dem Deployment in der Datenbank liegen, und Production soll nur durch eine bewusste Entscheidung aktualisiert werden. Die Git-Integration von Vercel deployt parallel zu GitHub Actions und garantiert deshalb keine Reihenfolge.

## Alternativen

- **Production Branch `main` in Vercel.** Jeder Merge veröffentlicht sofort, Migrationen laufen unabhängig davon. Ein Deployment kann vor seiner Migration live gehen.
- **Production Branch `release` in der Vercel-Git-Integration.** Bewusste Veröffentlichung, aber weiter keine Reihenfolge zwischen Migration und Deployment.
- **Workflow auf `release`: erst Migrationen, dann Deployment per Vercel CLI.** Reihenfolge garantiert, Zugangsdaten liegen in GitHub statt bei Vercel-Git.

## Entscheidung

- Production wird nur aus dem geschützten Branch `release` deployt. Code kommt per Pull Request von `main` nach `release` (Merge-Commit, [ADR 0013](0013-merge-commits-and-pr-stacks.md)). Die Protection entspricht der von `main`: PR-Pflicht, dieselben Status Checks, kein Force-Push, nicht löschbar.
- Der Workflow `production.yml` läuft bei jedem Push auf `release`. Er spielt zuerst die Migrationen in `foot-noted` ein und deployt danach mit `vercel deploy --prod`. Schlägt die Migration fehl, wird nicht deployt.
- Der Build läuft bei Vercel. Die Production-Variablen sind als Sensitive gesetzt und lassen sich nicht in den Runner laden.
- Die Git-Integration von Vercel ist für `main` und `release` abgeschaltet, alle anderen Branches erzeugen weiter geschützte Previews.
- Zugangsdaten für Production liegen im GitHub Environment `production`, das nur für `release` freigegeben ist.

## Konsequenzen

- Die Migration läuft vor dem Deployment, die alte App-Version läuft kurz gegen das neue Schema. Migrationen müssen abwärtskompatibel sein (expand/contract), destruktive Änderungen kommen in einem späteren Release.
- Ein fehlgeschlagener Deploy-Job nach erfolgreicher Migration lässt Schema und App auseinanderlaufen, bis der Lauf wiederholt wird.
- Migrationen werden nicht automatisch zurückgerollt.
- Der Vercel-Token gilt für das ganze Team, er ist ein sensibles Secret und läuft ab.
- Auf `main` entsteht kein Production-Deployment mehr, ein Release ist ein eigener Schritt.
