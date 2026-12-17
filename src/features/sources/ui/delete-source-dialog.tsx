"use client";

import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";

type DeleteSourceDialogProps = {
  sourceId: string;
  name: string;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

export function DeleteSourceDialog({ sourceId, name, remove }: Readonly<DeleteSourceDialogProps>) {
  return (
    <ConfirmDeleteDialog
      triggerLabel={`${name} löschen`}
      title="Quelle löschen?"
      description={`„${name}“ wird mit Datei, Text und Index gelöscht. Das lässt sich nicht rückgängig machen.`}
      confirmLabel="Quelle löschen"
      action={() => remove(sourceId)}
    />
  );
}
