"use client";

import Link from "next/link";
import { EllipsisVertical } from "lucide-react";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { navItemClass } from "./nav-styles";
import { USERS_ITEM } from "./nav-items";

export function MoreSheet({ logout }: Readonly<{ logout: React.ReactNode }>) {
  return (
    <Sheet>
      <SheetTrigger
        aria-label="Mehr"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 w-14 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
      >
        <EllipsisVertical aria-hidden className="size-5" />
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Mehr</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 px-4 pb-4">
          <div className="px-2">
            <ThemeSwitch />
          </div>
          <Link href={USERS_ITEM.href} className={navItemClass("sheet")}>
            {USERS_ITEM.icon}
            {USERS_ITEM.label}
          </Link>
          {logout}
        </div>
      </SheetContent>
    </Sheet>
  );
}
