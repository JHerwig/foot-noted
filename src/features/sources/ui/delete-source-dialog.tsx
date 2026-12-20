"use client";

import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";

type DeleteSourceDialogProps = {
  sourceId: string;
  name: string;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

// 32 px to look at. The pseudo element reaches 8 px beyond each edge, so that the 1 px border and the
// pixel snapping on dense screens still leave at least 44 px to tap.
const TRIGGER_CLASS = "relative -mt-1 -mr-1 size-8 after:absolute after:-inset-2";

export function DeleteSourceDialog({ sourceId, name, remove }: Readonly<DeleteSourceDialogProps>) {
  return (
    <ConfirmDeleteDialog
      triggerLabel={`${name} löschen`}
      title="Quelle löschen?"
      description={`„${name}“ wird mit Datei, Text und Index gelöscht. Das lässt sich nicht rückgängig machen.`}
      confirmLabel="Quelle löschen"
      action={() => remove(sourceId)}
      triggerClassName={TRIGGER_CLASS}
    />
  );
}
