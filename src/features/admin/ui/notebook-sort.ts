import type { NotebookOverview } from "../application/manage-notebooks";
import { compareNullable, type NotebookSortKey, type SortDirection } from "./user-list-query";

function compareNotebooks(
  a: NotebookOverview,
  b: NotebookOverview,
  key: NotebookSortKey,
  dir: SortDirection,
): number {
  switch (key) {
    case "sources":
      return compareNullable(a.sourceCount, b.sourceCount, dir);
    case "storage":
      return compareNullable(a.storageBytes, b.storageBytes, dir);
    case "lastQuestion":
      return compareNullable(
        a.lastQuestionAt?.getTime() ?? null,
        b.lastQuestionAt?.getTime() ?? null,
        dir,
      );
  }
}

// The number is the tie-breaker, so equal values keep the order in which the notebooks were made.
export function sortNotebooks(
  notebooks: NotebookOverview[],
  key: NotebookSortKey,
  dir: SortDirection,
): NotebookOverview[] {
  return notebooks.toSorted((a, b) => compareNotebooks(a, b, key, dir) || a.number - b.number);
}
