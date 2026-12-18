import Link from "next/link";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "./button";

type ButtonLinkProps = React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

// A navigation target that looks like a button. It stays a plain link: Base UI's Button would
// add button semantics (type or role) that are wrong for navigation.
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
