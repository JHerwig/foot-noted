import { Button } from "@/shared/ui/button";

// Shown when data cannot be loaded. A plain link reloads the page, so no client code is needed.
export function LoadError({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      role="alert"
      className="bg-warn-bg text-warn flex max-w-md flex-col items-start gap-3 rounded-lg p-4 text-sm"
    >
      <p>{children}</p>
      <Button variant="outline" render={<a href="" />}>
        Erneut versuchen
      </Button>
    </div>
  );
}
