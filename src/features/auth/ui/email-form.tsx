"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { Field, FormMessage, FormNotice } from "@/shared/ui/form-parts";
import { EMAIL_REQUIREMENTS } from "./field-requirements";
import type { ProfileFormState } from "./profile-form-state";

export const PROTECTED_EMAIL_REASON =
  "Dieses Konto ist geschützt. Die E-Mail-Adresse kann nicht geändert werden.";

type EmailFormProps = {
  action: (
    previous: ProfileFormState<"email">,
    formData: FormData,
  ) => Promise<ProfileFormState<"email">>;
  email: string | null;
  isProtected: boolean;
};

const initialState: ProfileFormState<"email"> = {};

export function EmailForm({ action, email, isProtected }: Readonly<EmailFormProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <Field
        name="email"
        label="E-Mail-Adresse"
        type="email"
        autoComplete="email"
        requirements={EMAIL_REQUIREMENTS}
        error={state.fieldErrors?.email}
        defaultValue={email ?? ""}
        disabled={isProtected}
      />
      {state.formError && <FormMessage>{state.formError}</FormMessage>}
      {state.notice && <FormNotice>{state.notice}</FormNotice>}
      {isProtected ? (
        <DisabledButton reason={PROTECTED_EMAIL_REASON}>Speichern</DisabledButton>
      ) : (
        <Button type="submit" disabled={isPending}>
          {isPending ? "Speichern …" : "Speichern"}
        </Button>
      )}
    </form>
  );
}
