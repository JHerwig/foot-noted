"use client";

import { ConfirmDeleteDialog } from "@/shared/ui/confirm-delete-dialog";
import type { NotebookFormState } from "./notebook-form-state";

const SHARED_DEMO_WARNING =
  "Dieses Notebook ist das Demo für alle Admins. Nach dem Löschen können User es nicht mehr kopieren. Bereits kopierte Notebooks bleiben erhalten.";

type DeleteNotebookDialogProps = {
  name: string;
  // The shared demo belongs to all admins, so deleting it needs an extra warning.
  sharedDemo?: boolean;
  // Already bound to the notebook, so that the client never names the notebook itself.
  action: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

export function DeleteNotebookDialog({
  name,
  sharedDemo,
  action,
}: Readonly<DeleteNotebookDialogProps>) {
  return (
    <ConfirmDeleteDialog
      triggerLabel={`${name} löschen`}
      title="Notebook löschen?"
      description={`„${name}“ wird unwiderruflich gelöscht, mit allen Quellen, Dateien, dem Index und dem Verlauf.`}
      warning={sharedDemo ? SHARED_DEMO_WARNING : undefined}
      confirmLabel="Notebook löschen"
      action={() => action({})}
    />
  );
}
