import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    // Solid in the light theme, outline only in the dark theme.
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground dark:border-line dark:bg-transparent",
        success: "bg-success-bg text-success dark:border-success dark:bg-transparent",
        warning: "bg-warn-bg text-warn dark:border-warn dark:bg-transparent",
        danger: "bg-danger-bg text-danger dark:border-danger dark:bg-transparent",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export function Badge({
  tone,
  className,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
