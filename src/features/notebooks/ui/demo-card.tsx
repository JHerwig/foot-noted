"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";
import type { NotebookFormState } from "./notebook-form-state";

type DemoCardProps = {
  label: string;
  pendingLabel: string;
  action: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

const initialState: NotebookFormState = {};

// A place in the notebook list, in the size of a notebook card, that offers the demo notebook.
export function DemoCard({ label, pendingLabel, action }: Readonly<DemoCardProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <div
      data-testid="demo-card"
      className="border-line flex min-h-28 items-center justify-center rounded-xl border border-dashed bg-transparent p-4"
    >
      <form action={formAction} className="flex flex-col items-center gap-2">
        <Button type="submit" variant="outline" disabled={isPending}>
          <Plus aria-hidden /> {isPending ? pendingLabel : label}
        </Button>
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
      </form>
    </div>
  );
}
