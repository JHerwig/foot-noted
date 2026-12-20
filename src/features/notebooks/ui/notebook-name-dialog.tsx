"use client";

import { useActionState, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Field, FormMessage } from "@/shared/ui/form-parts";
import { Label } from "@/shared/ui/label";
import { Switch } from "@/shared/ui/switch";
import { demoConfirmation } from "../domain/demo-confirmation";
import { NOTEBOOK_NAME_MAX_LENGTH } from "../domain/notebook-name";
import type { NotebookFormState } from "./notebook-form-state";

export type DemoSwitch = {
  // Whether the notebook is the shared demo now.
  initial: boolean;
  // The name of the shared demo, when it is another notebook than this one.
  otherDemoName?: string;
};

type NotebookNameDialogProps = {
  // The element that opens the dialog, with its own label or icon.
  trigger: React.ReactElement<{ children?: React.ReactNode }>;
  title: string;
  submitLabel: string;
  pendingLabel: string;
  defaultName?: string;
  // Only admins decide about the demo, so only they get the switch.
  demoSwitch?: DemoSwitch;
  action: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
};

const initialState: NotebookFormState = {};

// Shown in the info button inside the field (docs/ui-guidelines.md, "Eingabefelder").
const NOTEBOOK_NAME_REQUIREMENTS = `Höchstens ${NOTEBOOK_NAME_MAX_LENGTH} Zeichen.`;

// Shared by creating and renaming: a dialog with one name field and, for admins, the switch that
// makes the notebook the shared demo.
export function NotebookNameDialog({
  trigger,
  title,
  submitLabel,
  pendingLabel,
  defaultName,
  demoSwitch,
  action,
}: Readonly<NotebookNameDialogProps>) {
  const [open, setOpen] = useState(false);
  const [shared, setShared] = useState(demoSwitch?.initial ?? false);
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (previous: NotebookFormState, formData: FormData) => {
      const next = await action(previous, formData);
      if (next.done) close();
      return next;
    },
    initialState,
  );

  const confirmation = demoSwitch
    ? demoConfirmation({
        wasShared: demoSwitch.initial,
        shared,
        otherDemoName: demoSwitch.otherDemoName,
      })
    : null;

  function close() {
    setOpen(false);
    setConfirming(false);
    setShared(demoSwitch?.initial ?? false);
  }

  // The question comes before anything is sent, also when Enter submits the form.
  function askFirst(event: React.FormEvent<HTMLFormElement>) {
    if (!confirmation || confirming) return;
    event.preventDefault();
    setConfirming(true);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogTitle>{confirming && confirmation ? confirmation.title : title}</DialogTitle>
        <form action={formAction} onSubmit={askFirst} noValidate className="flex flex-col gap-4">
          {/* Hidden while the question is shown, so that the values are still sent with it. */}
          <div hidden={confirming} className="flex flex-col gap-4">
            <Field
              name="name"
              label="Name"
              autoComplete="off"
              error={state.fieldErrors?.name}
              requirements={NOTEBOOK_NAME_REQUIREMENTS}
              defaultValue={defaultName}
            />
            {demoSwitch && (
              <div className="flex items-center gap-3">
                <Switch
                  id="demo-switch"
                  checked={shared}
                  onCheckedChange={setShared}
                  aria-labelledby="demo-switch-label"
                  aria-describedby="demo-switch-hint"
                />
                <div className="flex flex-col">
                  <Label id="demo-switch-label" htmlFor="demo-switch">
                    Als Demo verwenden
                  </Label>
                  <p id="demo-switch-hint" className="text-muted-foreground text-xs">
                    Alle Admins bearbeiten es, User können es kopieren.
                  </p>
                </div>
              </div>
            )}
          </div>
          {demoSwitch && <input type="hidden" name="demo" value={shared ? "on" : "off"} />}
          {confirmation?.kind === "swap" && <input type="hidden" name="replace" value="true" />}
          {confirming && confirmation && <p className="text-sm">{confirmation.text}</p>}
          {state.formError && <FormMessage>{state.formError}</FormMessage>}
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" disabled={isPending}>
              {confirming && confirmation
                ? confirmation.confirmLabel
                : isPending
                  ? pendingLabel
                  : submitLabel}
            </Button>
            {confirming ? (
              <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                Zurück
              </Button>
            ) : (
              <DialogClose render={<Button type="button" variant="outline" />}>
                Abbrechen
              </DialogClose>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
