"use client";

import { useActionState } from "react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Field, FormMessage } from "@/shared/ui/form-parts";
import { AuthCard } from "./auth-card";
import type { AuthFormState } from "./auth-form-state";

type RegisterFormProps = {
  action: (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const initialState: AuthFormState = {};

export function RegisterForm({ action }: Readonly<RegisterFormProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <AuthCard>
      <form action={formAction} noValidate className="flex flex-col gap-4">
        <Field
          name="username"
          label="Benutzername"
          autoComplete="username"
          hint="3 bis 32 Zeichen: Kleinbuchstaben, Ziffern, Punkt, Unterstrich, Bindestrich."
          error={state.fieldErrors?.username}
          defaultValue={state.username}
        />
        <Field
          name="password"
          label="Passwort"
          type="password"
          autoComplete="new-password"
          hint="Mindestens 8 Zeichen."
          error={state.fieldErrors?.password}
        />
        {state.formError && <FormMessage>{state.formError}</FormMessage>}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Registrieren …" : "Registrieren"}
        </Button>
        <ButtonLink variant="ghost" href={ROUTES.login}>
          Zurück zur Anmeldung
        </ButtonLink>
      </form>
    </AuthCard>
  );
}
