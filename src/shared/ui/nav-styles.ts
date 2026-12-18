import { cn } from "@/shared/lib/utils";

// How icon and label are arranged: label beside the icon, or below it.
export type NavItemVariant = "horizontal" | "vertical";

// One look for every navigation entry, whether it is a link or a button (e.g. logout).
// An entry takes the space its parent offers (`flex-auto`) but never gets narrower than a touch
// target. The parent decides how much space that is: a `w-fit` parent keeps entries as wide as
// their content, a full-width parent shares the width between them. Context-specific looks come
// in through `className`.
export function navItemClass(
  variant: NavItemVariant,
  isActive = false,
  className?: string,
): string {
  return cn(
    "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 min-w-11 flex-auto items-center gap-2 rounded-lg text-sm font-medium outline-none focus-visible:ring-2",
    variant === "horizontal" && "justify-center px-3",
    variant === "vertical" && "flex-col justify-center gap-0.5 text-xs",
    isActive && "text-primary bg-secondary",
    className,
  );
}
