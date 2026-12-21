import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";
import { InfoTip } from "@/shared/ui/info-tip";
import { Label } from "@/shared/ui/label";

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  autoComplete: string;
  error?: string;
  defaultValue?: string;
  // Shown in the info button inside the field and as text for screen readers.
  requirements?: string;
  disabled?: boolean;
  placeholder?: string;
  // Right-aligned while the field is empty; what the user types starts on the left.
  placeholderEnd?: boolean;
  // Read out for the field by screen readers, for what a placeholder cannot carry alone.
  description?: string;
};

const REQUIREMENTS_LABEL = "Anforderungen für dieses Feld";

export function Field({
  name,
  label,
  type = "text",
  autoComplete,
  error,
  defaultValue,
  requirements,
  disabled,
  placeholder,
  placeholderEnd,
  description,
}: Readonly<FieldProps>) {
  const errorId = `${name}-error`;
  const requirementsId = `${name}-requirements`;
  const descriptionId = `${name}-description`;
  const describedBy =
    [error && errorId, requirements && requirementsId, description && descriptionId]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="relative">
        <Input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-11",
            requirements && "pr-11",
            placeholderEnd && "placeholder-shown:text-right",
          )}
        />
        {description && (
          <p id={descriptionId} className="sr-only">
            {description}
          </p>
        )}
        {requirements && (
          <>
            <p id={requirementsId} className="sr-only">
              {requirements}
            </p>
            <div className="absolute top-0 right-0">
              <InfoTip label={REQUIREMENTS_LABEL} content={requirements} />
            </div>
          </>
        )}
      </div>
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
