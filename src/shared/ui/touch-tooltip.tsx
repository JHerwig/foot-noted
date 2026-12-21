"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useRef, useState } from "react";
import type { TooltipProps } from "./tooltip";

const LONG_PRESS_MS = 500;
// The reasons for which the browser would close the tooltip again right after a long press.
const RELEASE_REASONS: readonly string[] = ["trigger-hover", "trigger-focus"];

// A touch screen has neither hover nor focus on a button, so the tooltip opens on a long press
// (docs/ui-guidelines.md). The tap that follows must not run the action of the button. Callers
// that control `open` themselves (TipButton, DisabledButton) open it on tap and need none of it.
export function TouchTooltip({
  content,
  contentId,
  children,
  ...rootProps
}: Readonly<TooltipProps>) {
  const [ownOpen, setOwnOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByTouch = useRef(false);
  const swallowClick = useRef(false);
  const controlled = rootProps.open !== undefined;

  function cancelTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  const onOpenChange: NonNullable<TooltipProps["onOpenChange"]> = (next, details) => {
    if (!controlled) {
      const kept = !next && openedByTouch.current && RELEASE_REASONS.includes(details.reason);
      if (kept) return;
      if (!next) openedByTouch.current = false;
      setOwnOpen(next);
    }
    rootProps.onOpenChange?.(next, details);
  };

  const touchHandlers = controlled
    ? {}
    : {
        onTouchStart() {
          swallowClick.current = false;
          cancelTimer();
          timer.current = setTimeout(() => {
            openedByTouch.current = true;
            swallowClick.current = true;
            setOwnOpen(true);
          }, LONG_PRESS_MS);
        },
        onTouchEnd: cancelTimer,
        onTouchMove: cancelTimer,
        onTouchCancel: cancelTimer,
        // The browser would open its own menu on a long press.
        onContextMenu(event: React.MouseEvent) {
          if (openedByTouch.current) event.preventDefault();
        },
        onClickCapture(event: React.MouseEvent) {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        },
      };

  return (
    <TooltipPrimitive.Root
      {...rootProps}
      open={controlled ? rootProps.open : ownOpen}
      onOpenChange={onOpenChange}
    >
      <TooltipPrimitive.Trigger render={children} {...touchHandlers} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner sideOffset={6} className="z-50">
          <TooltipPrimitive.Popup
            id={contentId}
            role="tooltip"
            className="bg-popover text-popover-foreground ring-foreground/10 rounded-md px-2.5 py-1.5 text-xs shadow-md ring-1"
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
