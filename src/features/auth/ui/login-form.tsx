"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { AuthCard, Field, FormMessage } from "./auth-form-parts";
import type { AuthFormState } from "./auth-form-state";

type LoginFormProps = {
  action: (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const initialState: AuthFormState = {};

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
          <Button type="button" variant="ghost" disabled>
            Passwort zurücksetzen
          </Button>
          <Button variant="ghost" render={<Link href={ROUTES.register} />}>
            Registrieren
          </Button>
        </div>
      </form>
    </AuthCard>
  );
}
