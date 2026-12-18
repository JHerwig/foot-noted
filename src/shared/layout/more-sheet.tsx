"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";

type MoreSheetProps = {
  // Shown as the sheet heading and as the accessible name of the trigger.
  title: string;
  triggerIcon: React.ReactNode;
  children: React.ReactNode;
};

export function MoreSheet({ title, triggerIcon, children }: Readonly<MoreSheetProps>) {
  return (
    <Sheet>
      <SheetTrigger
        aria-label={title}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 w-14 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
      >
        {triggerIcon}
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
