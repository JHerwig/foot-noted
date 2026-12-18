"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";

export type DemoFormState = { formError?: string };

// The action redirects to the new notebook, so it only returns when something went wrong.
export function DemoNotebookButton({
  action,
}: Readonly<{ action: (previous: DemoFormState) => Promise<DemoFormState> }>) {
  const [state, submit, pending] = useActionState(action, {});

  return (
    <form action={submit} className="flex flex-col items-start gap-2">
      <Button type="submit" variant="outline" className="min-h-11" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {pending ? "Demo wird angelegt …" : "Demo Notebook anlegen"}
      </Button>
      {pending ? (
        <p role="status" className="text-muted-foreground text-sm">
          Die drei PDFs werden verarbeitet. Das dauert einen Moment.
        </p>
      ) : null}
      {state.formError && !pending ? <FormMessage>{state.formError}</FormMessage> : null}
    </form>
  );
}
