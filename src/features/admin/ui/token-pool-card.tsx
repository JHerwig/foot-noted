"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { Field, FormMessage, FormNotice } from "@/shared/ui/form-parts";

export type PoolFormState = {
  fieldErrors?: { tokenLimit?: string; windowHours?: string };
  formError?: string;
  notice?: string;
};

type TokenPoolCardProps = {
  usedTokens: number;
  tokenLimit: number;
  windowHours: number;
  // When the window is over, already formatted for display.
  resetText: string;
  save: (previous: PoolFormState, formData: FormData) => Promise<PoolFormState>;
};

const initialState: PoolFormState = {};
const FULL = 100;

export function TokenPoolCard({
  usedTokens,
  tokenLimit,
  windowHours,
  resetText,
  save,
}: Readonly<TokenPoolCardProps>) {
  const [state, action, pending] = useActionState(save, initialState);
  const percent = Math.min(FULL, Math.round((usedTokens / tokenLimit) * FULL));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gemeinsames Token-Kontingent</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div
          role="progressbar"
          aria-label="Verbrauchtes Token-Kontingent"
          aria-valuemin={0}
          aria-valuemax={tokenLimit}
          aria-valuenow={Math.min(usedTokens, tokenLimit)}
          className="bg-muted h-3 w-full overflow-hidden rounded-full"
        >
          <div className="bg-primary h-full" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-sm">
          {usedTokens.toLocaleString("de-DE")} von {tokenLimit.toLocaleString("de-DE")} Tokens
          verbraucht. {resetText}
        </p>
        <form action={action} noValidate className="flex flex-col gap-3">
          <Field
            name="tokenLimit"
            label="Limit (Tokens)"
            autoComplete="off"
            defaultValue={String(tokenLimit)}
            error={state.fieldErrors?.tokenLimit}
          />
          <Field
            name="windowHours"
            label="Zeitfenster (Stunden)"
            autoComplete="off"
            defaultValue={String(windowHours)}
            error={state.fieldErrors?.windowHours}
          />
          <Button type="submit" className="min-h-11 self-start" disabled={pending}>
            Speichern
          </Button>
          {state.formError ? <FormMessage>{state.formError}</FormMessage> : null}
          {state.notice ? <FormNotice>{state.notice}</FormNotice> : null}
        </form>
      </CardContent>
    </Card>
  );
}
