"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import type { LoginFormState } from "./login-form-state";

type LoginFormProps = {
  action: (previous: LoginFormState, formData: FormData) => Promise<LoginFormState>;
};

const initialState: LoginFormState = {};

export function LoginForm({ action }: Readonly<LoginFormProps>) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <Card className="w-full max-w-sm min-w-70">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">foot-noted</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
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
          {state.formError && (
            <p role="alert" className="bg-warn-bg text-warn rounded-lg p-3 text-sm">
              {state.formError}
            </p>
          )}
          <Button type="submit" disabled={isPending}>
            {isPending ? "Anmelden …" : "Anmelden"}
          </Button>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="ghost" disabled>
              Passwort zurücksetzen
            </Button>
            <Button type="button" variant="ghost" disabled>
              Registrieren
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  autoComplete: string;
  error?: string;
  defaultValue?: string;
};

function Field({ name, label, type = "text", autoComplete, error, defaultValue }: FieldProps) {
  const errorId = `${name}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-11"
      />
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
