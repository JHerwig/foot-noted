import Link from "next/link";
import { ROUTES } from "@/shared/config/routes";
import { MoreSheet } from "./more-sheet";
import { NavLink } from "./nav-link";
import { BOTTOM_ITEMS, HEADER_ITEMS } from "./nav-items";
import type { NavItemVariant } from "./nav-styles";

type AppShellProps = {
  // The shell sits in shared/ and must not know the auth feature, so the page supplies logout.
  renderLogout: (variant: NavItemVariant) => React.ReactNode;
  children: React.ReactNode;
};

export function AppShell({ renderLogout, children }: Readonly<AppShellProps>) {
  return (
    <div className="flex h-dvh flex-col">
      <header className="bg-card border-line flex min-h-14 items-center gap-4 border-b px-4">
        <Link
          href={ROUTES.notebooks}
          className="font-heading focus-visible:ring-ring flex min-h-11 items-center rounded-lg text-lg font-semibold outline-none focus-visible:ring-2"
        >
          foot-noted
        </Link>
        <nav aria-label="Hauptnavigation" className="ml-4 hidden flex-1 items-center gap-1 md:flex">
          {HEADER_ITEMS.map((item) => (
            <NavLink key={item.href} {...item} variant="header" />
          ))}
          <div className="ml-auto">{renderLogout("header")}</div>
        </nav>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>

      <nav
        aria-label="Hauptnavigation"
        className="bg-card border-line flex items-stretch gap-1 border-t p-1 md:hidden"
      >
        <MoreSheet logout={renderLogout("sheet")} />
        {BOTTOM_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} variant="bottom" />
        ))}
      </nav>
    </div>
  );
}
