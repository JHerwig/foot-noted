import Link from "next/link";
import { EllipsisVertical } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { HeaderThemeSwitch } from "@/shared/theme/header-theme-switch";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { NavLink } from "@/shared/ui/nav-link";
import { navItemClass } from "@/shared/ui/nav-styles";
import { MoreSheet } from "./more-sheet";
import { ABOUT_ITEM, BOTTOM_ITEMS, HEADER_ITEMS, USERS_ITEM } from "./nav-items";

// The sheet lists its entries in full rows with a larger font than the header. `w-full` is needed
// because the logout button sits in a form, which does not stretch its button.
const SHEET_ITEM_CLASS = "hover:bg-accent w-full gap-3 px-2 text-base";

type AppShellProps = {
  // The user screen is only offered to admins (it is enforced on the page itself).
  isAdmin: boolean;
  // The shell sits in shared/ and must not know the auth feature, so the page supplies logout.
  // It receives the class that makes the button look like a navigation entry.
  renderLogout: (className: string) => React.ReactNode;
  children: React.ReactNode;
};

export function AppShell({ isAdmin, renderLogout, children }: Readonly<AppShellProps>) {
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
          <div className="flex w-fit items-center gap-1">
            {HEADER_ITEMS.filter((item) => isAdmin || item.href !== USERS_ITEM.href).map((item) => (
              <NavLink key={item.href} {...item} variant="horizontal" />
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <HeaderThemeSwitch />
            {renderLogout(navItemClass("horizontal"))}
          </div>
        </nav>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>

      <nav
        aria-label="Hauptnavigation"
        className="bg-card border-line flex h-(--footer-height) items-stretch gap-1 border-t p-1 md:hidden"
      >
        <MoreSheet title="Mehr" triggerIcon={<EllipsisVertical aria-hidden className="size-5" />}>
          <div className="px-2">
            <ThemeSwitch />
          </div>
          {isAdmin && <NavLink {...USERS_ITEM} variant="horizontal" className={SHEET_ITEM_CLASS} />}
          <NavLink {...ABOUT_ITEM} variant="horizontal" className={SHEET_ITEM_CLASS} />
          {renderLogout(navItemClass("horizontal", false, SHEET_ITEM_CLASS))}
        </MoreSheet>
        {BOTTOM_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} variant="vertical" iconOnly />
        ))}
      </nav>
    </div>
  );
}
