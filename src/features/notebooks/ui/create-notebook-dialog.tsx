"use client";

import { Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Field, FormMessage } from "@/shared/ui/form-parts";
import { NOTEBOOK_NAME_MAX_LENGTH } from "../domain/notebook-name";
import type { NotebookFormState } from "./notebook-form-state";

type CreateNotebookDialogProps = {
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

const initialState: NotebookFormState = {};

// Shown in the info button inside the field (docs/ui-guidelines.md, "Eingabefelder").
const NOTEBOOK_NAME_REQUIREMENTS = `Höchstens ${NOTEBOOK_NAME_MAX_LENGTH} Zeichen.`;

export function CreateNotebookDialog({ action }: Readonly<CreateNotebookDialogProps>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (previous: NotebookFormState, formData: FormData) => {
      const next = await action(previous, formData);
      if (next.done) setOpen(false);
      return next;
    },
    initialState,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden /> Notebook anlegen
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Notebook anlegen</DialogTitle>
        <form action={formAction} noValidate className="flex flex-col gap-4">
          <Field
            name="name"
            label="Name"
            autoComplete="off"
            error={state.fieldErrors?.name}
            requirements={NOTEBOOK_NAME_REQUIREMENTS}
          />
          {state.formError && <FormMessage>{state.formError}</FormMessage>}
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Anlegen …" : "Anlegen"}
            </Button>
            <DialogClose render={<Button type="button" variant="outline" />}>Abbrechen</DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
