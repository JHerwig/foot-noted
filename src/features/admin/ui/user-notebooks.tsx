"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/shared/ui/button";
import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { ListNotebooksResult, NotebookOverview } from "../application/manage-notebooks";
import { formatBytes } from "./format-bytes";
import { sortNotebooks } from "./notebook-sort";
import { SortButtons } from "./sort-buttons";
import {
  NOTEBOOK_SORT_KEYS,
  toggleSort,
  type NotebookSortKey,
  type SortDirection,
} from "./user-list-query";

// The sorting of all notebook rows, kept by the list so that it lands in the URL.
export type NotebookSortControl = {
  key: NotebookSortKey;
  dir: SortDirection;
  onChange: (key: NotebookSortKey, dir: SortDirection) => void;
};

type UserNotebooksProps = {
  userId: string;
  username: string;
  // Both are bound to the signed-in admin on the server. The client only names what to act on.
  load: (userId: string) => Promise<ListNotebooksResult>;
  remove: (notebookId: string) => Promise<ConfirmDeleteState>;
  // Without it the rows come newest question first and cannot be re-sorted.
  sort?: NotebookSortControl;
};

type View =
  | { status: "closed" }
  | { status: "loading" }
  | { status: "ready"; notebooks: NotebookOverview[] }
  | { status: "error"; message: string };

const NOTEBOOK_SORT_LABELS: Record<NotebookSortKey, string> = {
  sources: "Quellen",
  storage: "Speicher",
  lastQuestion: "Letzte Frage",
};
const NOTEBOOK_SORT_OPTIONS = NOTEBOOK_SORT_KEYS.map((key) => ({
  key,
  label: NOTEBOOK_SORT_LABELS[key],
}));
const DEFAULT_SORT = { key: "lastQuestion", dir: "desc" } as const;

const NO_QUESTION = "–";
const LOAD_FAILED = "Die Notebooks konnten nicht geladen werden.";
const DELETE_NOTEBOOK =
  "Notebook löschen: Entfernt das Notebook mit allen Quellen, Dateien und dem Verlauf. Du bestätigst vorher.";

const MESSAGES: Record<Exclude<ListNotebooksResult["status"], "ok">, string> = {
  forbidden: "Dafür fehlt die Berechtigung.",
  "not-found": "Diesen User gibt es nicht mehr.",
  "not-allowed": "Von diesem User lassen sich keine Notebooks anzeigen.",
  unavailable: LOAD_FAILED,
};

function lastQuestion(notebook: NotebookOverview): string {
  return notebook.lastQuestionAt
    ? notebook.lastQuestionAt.toLocaleDateString("de-DE")
    : NO_QUESTION;
}

// One line per notebook of a user: numbers and a date only, never a name or a question.
export function UserNotebooks({
  userId,
  username,
  load,
  remove,
  sort,
}: Readonly<UserNotebooksProps>) {
  const [view, setView] = useState<View>({ status: "closed" });
  const panelId = useId();
  const open = view.status !== "closed";
  const order = sort ?? DEFAULT_SORT;

  async function fetchNotebooks() {
    setView({ status: "loading" });
    try {
      const result = await load(userId);
      setView(
        result.status === "ok"
          ? { status: "ready", notebooks: result.notebooks }
          : { status: "error", message: MESSAGES[result.status] },
      );
    } catch {
      setView({ status: "error", message: LOAD_FAILED });
    }
  }

  async function removeAndReload(notebookId: string): Promise<ConfirmDeleteState> {
    const next = await remove(notebookId);
    if (next.done) await fetchNotebooks();
    return next;
  }

  return (
    <div className="basis-full">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? setView({ status: "closed" }) : void fetchNotebooks())}
      >
        <ChevronDown aria-hidden className={open ? "rotate-180" : undefined} />
        {open ? `Notebooks von ${username} ausblenden` : `Notebooks von ${username} anzeigen`}
      </Button>
      <div id={panelId} hidden={!open} className="mt-2">
        {view.status === "loading" ? (
          <p role="status" className="text-muted-foreground text-sm">
            Notebooks werden geladen …
          </p>
        ) : null}
        {view.status === "error" ? (
          <div
            role="alert"
            className="bg-warn-bg text-warn flex max-w-md flex-col items-start gap-3 rounded-lg p-4 text-sm"
          >
            <p>{view.message}</p>
            <Button type="button" variant="outline" onClick={() => void fetchNotebooks()}>
              Erneut versuchen
            </Button>
          </div>
        ) : null}
        {view.status === "ready" && view.notebooks.length === 0 ? (
          <p className="text-muted-foreground text-sm">Dieser User hat keine Notebooks.</p>
        ) : null}
        {view.status === "ready" && view.notebooks.length > 0 ? (
          <div className="flex flex-col gap-2">
            {sort && view.notebooks.length > 1 ? (
              <SortButtons
                label={`Notebooks von ${username} sortieren`}
                options={NOTEBOOK_SORT_OPTIONS}
                sort={sort.key}
                dir={sort.dir}
                onSort={(key) => {
                  const next = toggleSort({ key: sort.key, dir: sort.dir }, key);
                  sort.onChange(next.key, next.dir);
                }}
              />
            ) : null}
            <ul aria-label={`Notebooks von ${username}`} className="flex flex-col gap-2">
              {sortNotebooks(view.notebooks, order.key, order.dir).map((notebook) => (
                <li
                  key={notebook.id}
                  className="border-line flex items-center justify-between gap-3 rounded-lg border p-2"
                >
                  <span className="flex flex-col text-sm">
                    <span className="font-medium">Notebook {notebook.number}</span>
                    <span className="text-muted-foreground text-xs">
                      {notebook.sourceCount} {notebook.sourceCount === 1 ? "Quelle" : "Quellen"} ·{" "}
                      {formatBytes(notebook.storageBytes)} · letzte Frage {lastQuestion(notebook)}
                    </span>
                  </span>
                  <ConfirmDeleteDialog
                    triggerLabel={`Notebook ${notebook.number} von ${username} löschen`}
                    title={`Notebook ${notebook.number} von ${username} löschen?`}
                    description="Das Notebook mit allen Quellen, Dateien und dem Verlauf wird gelöscht."
                    triggerTooltip={DELETE_NOTEBOOK}
                    triggerClassName="min-h-11 min-w-11"
                    confirmLabel="Notebook löschen"
                    action={() => removeAndReload(notebook.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
