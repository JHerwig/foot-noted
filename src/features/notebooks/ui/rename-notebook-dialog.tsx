"use client";

import { Pencil } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { NotebookNameDialog } from "./notebook-name-dialog";
import type { NotebookFormState } from "./notebook-form-state";

type RenameNotebookDialogProps = {
  name: string;
  // Already bound to the notebook, so that the client never names the notebook itself.
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

export function RenameNotebookDialog({ name, action }: Readonly<RenameNotebookDialogProps>) {
  return (
    <NotebookNameDialog
      trigger={
        <Button variant="outline" size="icon" aria-label={`${name} umbenennen`}>
          <Pencil aria-hidden />
        </Button>
      }
      title="Notebook umbenennen"
      submitLabel="Speichern"
      pendingLabel="Speichern …"
      defaultName={name}
      action={action}
    />
  );
}
