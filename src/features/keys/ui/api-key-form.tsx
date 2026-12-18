"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/shared/ui/button";
import { Field, FormMessage, FormNotice } from "@/shared/ui/form-parts";

export type ApiKeyFormState = { error?: string; notice?: string; saved?: number };

type ApiKeyFormProps = {
  providerLabel: string;
  // The end of the stored key, or null if there is none. The key itself never reaches the page.
  hint: string | null;
  save: (previous: ApiKeyFormState, formData: FormData) => Promise<ApiKeyFormState>;
  remove: (previous: ApiKeyFormState) => Promise<ApiKeyFormState>;
};

const initialState: ApiKeyFormState = {};

export function ApiKeyForm({ providerLabel, hint, save, remove }: Readonly<ApiKeyFormProps>) {
  const [saveState, saveAction, saving] = useActionState(save, initialState);
  const [removeState, removeAction, removing] = useActionState(remove, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const state = removeState.notice || removeState.error ? removeState : saveState;

  // The field must not keep the key after it was saved.
  useEffect(() => {
    if (saveState.saved) formRef.current?.reset();
  }, [saveState.saved]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {hint ? (
          <>
            Gespeichert: Key, der auf <span className="font-mono">…{hint}</span> endet.
          </>
        ) : (
          "Kein Key gespeichert."
        )}
      </p>
      <form ref={formRef} action={saveAction} noValidate className="flex flex-col gap-3">
        <Field
          name="apiKey"
          label={hint ? `${providerLabel}-API-Key ersetzen` : `${providerLabel}-API-Key`}
          type="password"
          autoComplete="off"
        />
        <Button type="submit" className="min-h-11" disabled={saving}>
          {hint ? "Key ersetzen" : "Key hinterlegen"}
        </Button>
      </form>
      {hint ? (
        <form action={removeAction}>
          <Button type="submit" variant="outline" className="min-h-11" disabled={removing}>
            Key löschen
          </Button>
        </form>
      ) : null}
      {state.error ? <FormMessage>{state.error}</FormMessage> : null}
      {state.notice ? <FormNotice>{state.notice}</FormNotice> : null}
    </div>
  );
}
