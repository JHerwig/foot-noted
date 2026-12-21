import { ButtonLink } from "@/shared/ui/button-link";

// Shown when data cannot be loaded. A plain link reloads the page, so no client code is needed.
export function LoadError({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      role="alert"
      className="bg-warn-bg text-warn flex max-w-md flex-col items-start gap-3 rounded-lg p-4 text-sm"
    >
      <p>{children}</p>
      <ButtonLink variant="outline" href="">
        Erneut versuchen
      </ButtonLink>
    </div>
  );
}
