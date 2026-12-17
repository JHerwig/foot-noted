"use client";

import Link from "next/link";
import { EllipsisVertical } from "lucide-react";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";
import { LOGOUT_ITEM, USERS_ITEM } from "./nav-items";

const sheetLinkClass =
  "hover:bg-accent focus-visible:ring-ring flex min-h-11 items-center gap-3 rounded-lg px-2 outline-none focus-visible:ring-2";

export function MoreSheet() {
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
          {[USERS_ITEM, LOGOUT_ITEM].map(({ href, label, icon }) => (
            <SheetClose key={href} render={<Link href={href} className={sheetLinkClass} />}>
              {icon}
              {label}
            </SheetClose>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
