"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/shared/ui/button";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { Field, FormMessage, FormNotice } from "@/shared/ui/form-parts";

export type ApiKeyFormState = { error?: string; notice?: string; saved?: number };

type ApiKeyFormProps = {
  providerLabel: string;
  // The end of the stored key, or null if there is none. The key itself never reaches the page.
  hint: string | null;
  // False when the server has no encryption secret: keys cannot be stored then.
  encryptionReady?: boolean;
  save: (previous: ApiKeyFormState, formData: FormData) => Promise<ApiKeyFormState>;
  remove: (previous: ApiKeyFormState) => Promise<ApiKeyFormState>;
};

const initialState: ApiKeyFormState = {};

const MASK = "••••";

const NOT_READY_NOTICE =
  "Keys können gerade nicht hinterlegt werden: Die Verschlüsselung ist nicht eingerichtet.";

export function ApiKeyForm({
  providerLabel,
  hint,
  encryptionReady = true,
  save,
  remove,
}: Readonly<ApiKeyFormProps>) {
  const [saveState, saveAction, saving] = useActionState(save, initialState);
  const [removeState, removeAction, removing] = useActionState(remove, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const saveLabel = hint ? "Key ersetzen" : "Key hinterlegen";
  const state = removeState.notice || removeState.error ? removeState : saveState;

  // The field must not keep the key after it was saved.
  useEffect(() => {
    if (saveState.saved) formRef.current?.reset();
  }, [saveState.saved]);

  return (
    <div className="flex flex-col gap-4">
      {hint ? null : <p className="text-sm">Kein Key gespeichert.</p>}
      <form ref={formRef} action={saveAction} noValidate className="flex flex-col gap-3">
        <Field
          name="apiKey"
          label={hint ? `${providerLabel}-API-Key ersetzen` : `${providerLabel}-API-Key`}
          autoComplete="off"
          disabled={!encryptionReady}
          placeholder={hint ? `${MASK}${hint}` : undefined}
          placeholderEnd
          description={hint ? `Gespeichert ist ein Key, der auf ${hint} endet.` : undefined}
        />
        {encryptionReady ? (
          <Button type="submit" className="min-h-11" disabled={saving}>
            {saveLabel}
          </Button>
        ) : (
          <DisabledButton reason={NOT_READY_NOTICE} className="min-h-11">
            {saveLabel}
          </DisabledButton>
        )}
      </form>
      {hint ? (
        <form action={removeAction}>
          <Button type="submit" variant="outline" className="min-h-11" disabled={removing}>
            Key löschen
          </Button>
        </form>
      ) : null}
      {encryptionReady ? null : <FormMessage>{NOT_READY_NOTICE}</FormMessage>}
      {state.error ? <FormMessage>{state.error}</FormMessage> : null}
      {state.notice ? <FormNotice>{state.notice}</FormNotice> : null}
    </div>
  );
}
