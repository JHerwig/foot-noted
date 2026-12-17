"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";

type NavLinkProps = {
  href: string;
  label: string;
  icon: React.ReactNode;
  variant: "header" | "bottom";
};

export function NavLink({ href, label, icon, variant }: NavLinkProps) {
  const isActive = isActivePath(usePathname(), href);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={variant === "bottom" ? label : undefined}
      className={cn(
        "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium outline-none focus-visible:ring-2",
        variant === "header" && "px-3",
        variant === "bottom" && "min-w-11 flex-1 flex-col gap-0.5 text-xs",
        isActive && "text-primary bg-secondary",
      )}
    >
      {icon}
      <span className={cn(variant === "bottom" && "sr-only")}>{label}</span>
    </Link>
  );
}
