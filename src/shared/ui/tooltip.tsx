"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";

type TooltipProps = Omit<TooltipPrimitive.Root.Props, "children"> & {
  content: React.ReactNode;
  // Lets the trigger reference the tooltip through aria-describedby.
  contentId?: string;
  // The element the tooltip belongs to. It receives the hover and focus handlers.
  children: React.ReactElement;
};

// Opens on hover and focus, closes with Esc and stays open while the pointer is on it
// (docs/ui-guidelines.md, WCAG 1.4.13).
export function Tooltip({ content, contentId, children, ...rootProps }: Readonly<TooltipProps>) {
  return (
    <TooltipPrimitive.Root {...rootProps}>
      <TooltipPrimitive.Trigger render={children} />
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
