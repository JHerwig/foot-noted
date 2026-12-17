"use client";

import { useActionState, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Field, FormMessage } from "@/shared/ui/form-parts";
import type { NotebookFormState } from "./notebook-form-state";

type NotebookNameDialogProps = {
  // The element that opens the dialog, with its own label or icon.
  trigger: React.ReactElement<{ children?: React.ReactNode }>;
  title: string;
  submitLabel: string;
  pendingLabel: string;
  defaultName?: string;
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

const initialState: NotebookFormState = {};

// Shared by creating and renaming: a dialog with one name field.
export function NotebookNameDialog({
  trigger,
  title,
  submitLabel,
  pendingLabel,
  defaultName,
  action,
}: Readonly<NotebookNameDialogProps>) {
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
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <form action={formAction} noValidate className="flex flex-col gap-4">
          <Field
            name="name"
            label="Name"
            autoComplete="off"
            error={state.fieldErrors?.name}
            hint="Höchstens 80 Zeichen."
            defaultValue={defaultName}
          />
          {state.formError && <FormMessage>{state.formError}</FormMessage>}
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" disabled={isPending}>
              {isPending ? pendingLabel : submitLabel}
            </Button>
            <DialogClose render={<Button type="button" variant="outline" />}>Abbrechen</DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
