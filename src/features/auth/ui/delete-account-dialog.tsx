"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { FormMessage } from "@/shared/ui/form-parts";

export const ADMIN_DELETE_REASON = "Ein Admin-Konto kann nicht gelöscht werden.";
export const PROTECTED_DELETE_REASON = "Dieses Konto ist geschützt und kann nicht gelöscht werden.";

type DeleteState = { formError?: string };

type DeleteAccountDialogProps = {
  action: (previous: DeleteState, formData: FormData) => Promise<DeleteState>;
  // Set when the account must not be deleted: the button stays visible and explains why.
  blockedReason?: string;
};

const initialState: DeleteState = {};

function DeleteAccountLabel() {
  return (
    <>
      <Trash2 aria-hidden />
      Konto löschen
    </>
  );
}

export function DeleteAccountDialog({ action, blockedReason }: Readonly<DeleteAccountDialogProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  if (blockedReason)
    return (
      <DisabledButton reason={blockedReason}>
        <DeleteAccountLabel />
      </DisabledButton>
    );

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <DeleteAccountLabel />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Konto löschen?</AlertDialogTitle>
        <AlertDialogDescription>
          Dein Konto und alle zugehörigen Daten werden unwiderruflich gelöscht: Notebooks, Quellen,
          Dateien, Verlauf und hinterlegte Schlüssel. Dein Benutzername wird danach wieder frei.
        </AlertDialogDescription>
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
        <form action={formAction} className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button type="submit" variant="destructive" disabled={isPending}>
            {isPending ? "Löschen …" : "Konto endgültig löschen"}
          </Button>
          <AlertDialogClose render={<Button type="button" variant="outline" />}>
            Abbrechen
          </AlertDialogClose>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
