"use client";

import { Plus } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { NotebookNameDialog } from "./notebook-name-dialog";
import type { NotebookFormState } from "./notebook-form-state";

type CreateNotebookDialogProps = {
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

export function CreateNotebookDialog({ action }: Readonly<CreateNotebookDialogProps>) {
  return (
    <NotebookNameDialog
      trigger={
        <Button>
          <Plus aria-hidden /> Notebook anlegen
        </Button>
      }
      title="Notebook anlegen"
      submitLabel="Anlegen"
      pendingLabel="Anlegen …"
      action={action}
    />
  );
}
