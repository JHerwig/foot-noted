import { cn } from "@/shared/lib/utils";

export type NavItemVariant = "header" | "bottom" | "sheet";

// One look for every navigation entry, whether it is a link or a button (e.g. logout).
export function navItemClass(variant: NavItemVariant, isActive = false): string {
  return cn(
    "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium outline-none focus-visible:ring-2",
    variant === "header" && "justify-center px-3",
    variant === "bottom" && "min-w-11 flex-1 flex-col justify-center gap-0.5 text-xs",
    variant === "sheet" && "hover:bg-accent w-full gap-3 px-2 text-base",
    isActive && "text-primary bg-secondary",
  );
}
