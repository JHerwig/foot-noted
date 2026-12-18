"use client";

import { ConfirmDeleteDialog } from "@/shared/ui/confirm-delete-dialog";
import type { NotebookFormState } from "./notebook-form-state";

type DeleteNotebookDialogProps = {
  name: string;
  // Already bound to the notebook, so that the client never names the notebook itself.
  action: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

export function DeleteNotebookDialog({ name, action }: Readonly<DeleteNotebookDialogProps>) {
  return (
    <ConfirmDeleteDialog
      triggerLabel={`${name} löschen`}
      title="Notebook löschen?"
      description={`„${name}“ wird unwiderruflich gelöscht, mit allen Quellen, Dateien, dem Index und dem Verlauf.`}
      confirmLabel="Notebook löschen"
      action={() => action({})}
    />
  );
}
