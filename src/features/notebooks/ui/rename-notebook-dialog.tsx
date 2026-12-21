"use client";

import { Pencil } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { NotebookNameDialog, type DemoSwitch } from "./notebook-name-dialog";
import type { NotebookFormState } from "./notebook-form-state";

type RenameNotebookDialogProps = {
  name: string;
  // Only given to admins, for a notebook of theirs or the shared demo.
  demoSwitch?: DemoSwitch;
  // Already bound to the notebook, so that the client never names the notebook itself.
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

export function RenameNotebookDialog({
  name,
  demoSwitch,
  action,
}: Readonly<RenameNotebookDialogProps>) {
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
      demoSwitch={demoSwitch}
      action={action}
    />
  );
}
