"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { Field, FormMessage } from "@/shared/ui/form-parts";
import { Tooltip } from "@/shared/ui/tooltip";
import { AuthCard } from "./auth-card";
import type { AuthFormState } from "./auth-form-state";

type LoginFormProps = {
  action: (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const initialState: AuthFormState = {};

// Password reset and registration are not part of the current scope, see #68.
const UNAVAILABLE_HINT = "In Entwicklung...";

function UnavailableButton({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Tooltip content={UNAVAILABLE_HINT}>
      <Button type="button" variant="ghost" disabled focusableWhenDisabled>
        {children}
      </Button>
    </Tooltip>
  );
}

export function LoginForm({ action }: Readonly<LoginFormProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <AuthCard>
      <form action={formAction} noValidate className="flex flex-col gap-4">
        <Field
          name="username"
          label="Benutzername"
          autoComplete="username"
          error={state.fieldErrors?.username}
          defaultValue={state.username}
        />
        <Field
          name="password"
          label="Passwort"
          type="password"
          autoComplete="current-password"
          error={state.fieldErrors?.password}
        />
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Anmelden …" : "Anmelden"}
        </Button>
        <div className="flex flex-wrap justify-between gap-2">
          <UnavailableButton>Passwort zurücksetzen</UnavailableButton>
          <UnavailableButton>Registrieren</UnavailableButton>
        </div>
      </form>
    </AuthCard>
  );
}
