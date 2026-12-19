"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";
import type { NotebookFormState } from "./notebook-form-state";

type DeleteNotebookDialogProps = {
  name: string;
  // Already bound to the notebook, so that the client never names the notebook itself.
  action: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

const initialState: NotebookFormState = {};

export function DeleteNotebookDialog({ name, action }: Readonly<DeleteNotebookDialogProps>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(async (previous: NotebookFormState) => {
    const next = await action(previous);
    if (next.done) setOpen(false);
    return next;
  }, initialState);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button variant="destructive" size="icon" aria-label={`${name} löschen`}>
            <Trash2 aria-hidden />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogTitle>Notebook löschen?</AlertDialogTitle>
        <AlertDialogDescription>
          „{name}“ wird unwiderruflich gelöscht, mit allen Quellen, Dateien, dem Index und dem
          Verlauf.
        </AlertDialogDescription>
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
        <form action={formAction} className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button type="submit" variant="destructive" disabled={isPending}>
            {isPending ? "Löschen …" : "Notebook löschen"}
          </Button>
          <AlertDialogClose render={<Button type="button" variant="outline" />}>
            Abbrechen
          </AlertDialogClose>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
