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
} from "./alert-dialog";
import { Button } from "./button";
import { FormMessage } from "./form-parts";

export type ConfirmDeleteState = { done?: boolean; formError?: string };

type ConfirmDeleteDialogProps = {
  // Names the trash button for screen readers, e.g. "Skript.pdf löschen".
  triggerLabel: string;
  title: string;
  description: string;
  // An extra warning under the description, for what the deletion means beyond the thing itself.
  warning?: string;
  confirmLabel: string;
  // Already bound to the thing to delete, so that the client never names it itself.
  action: () => Promise<ConfirmDeleteState>;
  // Lets a caller make the trash button more compact than the default touch size.
  triggerClassName?: string;
};

const initialState: ConfirmDeleteState = {};
const PENDING_LABEL = "Löschen …";

// Asks before anything is deleted. Cancel, Esc and a click outside close it without deleting.
export function ConfirmDeleteDialog({
  triggerLabel,
  title,
  description,
  warning,
  confirmLabel,
  action,
  triggerClassName,
}: Readonly<ConfirmDeleteDialogProps>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(async () => {
    const next = await action();
    if (next.done) setOpen(false);
    return next;
  }, initialState);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="destructive"
            size="icon"
            aria-label={triggerLabel}
            className={triggerClassName}
          >
            <Trash2 aria-hidden />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        {warning && (
          <p role="note" className="bg-warn-bg text-warn rounded-lg p-3 text-sm">
            {warning}
          </p>
        )}
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
        <form action={formAction} className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button type="submit" variant="destructive" disabled={isPending}>
            {isPending ? PENDING_LABEL : confirmLabel}
          </Button>
          <AlertDialogClose render={<Button type="button" variant="outline" />}>
            Abbrechen
          </AlertDialogClose>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
