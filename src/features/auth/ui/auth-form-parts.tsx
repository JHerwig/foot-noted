import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

export function AuthCard({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Card className="w-full max-w-sm min-w-70">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">foot-noted</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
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
  hint?: string;
  disabled?: boolean;
};

export function Field({
  name,
  label,
  type = "text",
  autoComplete,
  error,
  defaultValue,
  hint,
  disabled,
}: Readonly<FieldProps>) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-11"
      />
      {hint && (
        <p id={hintId} className="text-muted-foreground text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <p role="alert" className="bg-warn-bg text-warn rounded-lg p-3 text-sm">
      {children}
    </p>
  );
}

export function FormNotice({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <p role="status" className="bg-muted text-foreground rounded-lg p-3 text-sm">
      {children}
    </p>
  );
}
