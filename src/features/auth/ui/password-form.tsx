"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { Field, FormMessage, FormNotice } from "@/shared/ui/form-parts";
import { PASSWORD_REQUIREMENTS } from "./field-requirements";
import type { ProfileFormState } from "./profile-form-state";

export const PROTECTED_PASSWORD_REASON =
  "Dieses Konto ist geschützt. Das Passwort kann nicht geändert werden.";

type PasswordFields = "currentPassword" | "newPassword";

type PasswordFormProps = {
  action: (
    previous: ProfileFormState<PasswordFields>,
    formData: FormData,
  ) => Promise<ProfileFormState<PasswordFields>>;
  isProtected: boolean;
};

const initialState: ProfileFormState<PasswordFields> = {};

export function PasswordForm({ action, isProtected }: Readonly<PasswordFormProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <Field
        name="currentPassword"
        label="Aktuelles Passwort"
        type="password"
        autoComplete="current-password"
        error={state.fieldErrors?.currentPassword}
        disabled={isProtected}
      />
      <Field
        name="newPassword"
        label="Neues Passwort"
        type="password"
        autoComplete="new-password"
        requirements={PASSWORD_REQUIREMENTS}
        error={state.fieldErrors?.newPassword}
        disabled={isProtected}
      />
      {state.formError && <FormMessage>{state.formError}</FormMessage>}
      {state.notice && <FormNotice>{state.notice}</FormNotice>}
      {isProtected ? (
        <DisabledButton reason={PROTECTED_PASSWORD_REASON}>Passwort ändern</DisabledButton>
      ) : (
        <Button type="submit" disabled={isPending}>
          {isPending ? "Speichern …" : "Passwort ändern"}
        </Button>
      )}
    </form>
  );
}
