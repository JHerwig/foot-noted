"use client";

import { useId, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";

type DisabledButtonProps = {
  children: React.ReactNode;
  // Why the action is not available. Shown on hover, focus and tap, closable with Esc.
  reason: string;
  className?: string;
};

// Stays focusable (`aria-disabled` instead of `disabled`), otherwise its explanation could not be
// reached by keyboard or touch (docs/ui-guidelines.md). The button styles dim it for `aria-disabled`.
export function DisabledButton({ children, reason, className }: Readonly<DisabledButtonProps>) {
  const [open, setOpen] = useState(false);
  const reasonId = useId();

  return (
    <Tooltip content={reason} contentId={reasonId} open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        aria-disabled="true"
        aria-describedby={reasonId}
        className={className}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
    </Tooltip>
  );
}
