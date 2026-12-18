"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";
import { navItemClass } from "./nav-styles";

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
      className={navItemClass(variant, isActive)}
    >
      {icon}
      <span className={cn(variant === "bottom" && "sr-only")}>{label}</span>
    </Link>
  );
}
