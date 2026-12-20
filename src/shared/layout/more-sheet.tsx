"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";

type MoreSheetProps = {
  // Shown as the sheet heading and as the accessible name of the trigger.
  title: string;
  triggerIcon: React.ReactNode;
  children: React.ReactNode;
};

export function MoreSheet({ title, triggerIcon, children }: Readonly<MoreSheetProps>) {
  const [open, setOpen] = useState(false);

  // The sheet is not modal and ends above the bottom navigation, which stays usable. Otherwise the
  // last row of the sheet would sit where the trigger was and a second tap would hit it.
  // Following a link leaves the page the sheet belongs to, so the sheet must not stay open on top
  // of the next screen. Closing on any link click keeps the sheet unaware of what it contains.
  const closeWhenLinkIsFollowed = (event: React.MouseEvent) => {
    if (event.target instanceof Element && event.target.closest("a[href]")) setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetTrigger
        aria-label={title}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 w-14 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
      >
        {triggerIcon}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl data-[side=bottom]:bottom-(--footer-height)"
        overlayClassName="bottom-(--footer-height)"
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 pb-4"
          onClick={closeWhenLinkIsFollowed}
        >
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
