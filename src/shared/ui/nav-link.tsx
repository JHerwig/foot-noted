"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";
import { navItemClass, type NavItemVariant } from "./nav-styles";

type NavLinkProps = {
  href: string;
  label: string;
  icon: React.ReactNode;
  variant: NavItemVariant;
  // Hides the label visually, it stays available to screen readers.
  iconOnly?: boolean;
  // Defaults to comparing the current path with href.
  isActive?: boolean;
  className?: string;
};

export function NavLink({
  href,
  label,
  icon,
  variant,
  iconOnly = false,
  isActive,
  className,
}: NavLinkProps) {
  const pathname = usePathname();
  const active = isActive ?? isActivePath(pathname, href);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={iconOnly ? label : undefined}
      className={navItemClass(variant, active, className)}
    >
      {icon}
      <span className={cn(iconOnly && "sr-only")}>{label}</span>
    </Link>
  );
}
