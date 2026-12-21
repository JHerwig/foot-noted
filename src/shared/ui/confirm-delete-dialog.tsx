"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useId, useState } from "react";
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
import { Tooltip } from "./tooltip";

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
  // Says what the deletion does, shown when the trash button is hovered or focused.
  triggerTooltip?: string;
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
  triggerTooltip,
}: Readonly<ConfirmDeleteDialogProps>) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const [state, formAction, isPending] = useActionState(async () => {
    const next = await action();
    if (next.done) setOpen(false);
    return next;
  }, initialState);

  const trigger = (
    <AlertDialogTrigger
      render={
        <Button
          variant="destructive"
          size="icon"
          aria-label={triggerLabel}
          aria-describedby={triggerTooltip ? tooltipId : undefined}
          className={triggerClassName}
        >
          <Trash2 aria-hidden />
        </Button>
      }
    />
  );

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {triggerTooltip ? (
        <Tooltip content={triggerTooltip} contentId={tooltipId}>
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}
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
