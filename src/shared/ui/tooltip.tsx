"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { TouchTooltip } from "./touch-tooltip";

export type TooltipProps = Omit<TooltipPrimitive.Root.Props, "children"> & {
  content: React.ReactNode;
  // Lets the trigger reference the tooltip through aria-describedby.
  contentId?: string;
  // The element the tooltip belongs to. It receives the hover and focus handlers.
  children: React.ReactElement;
};

// Opens on hover and focus, on touch after a long press, closes with Esc and stays open while the
// pointer is on it (docs/ui-guidelines.md, WCAG 1.4.13). The behavior lives in TouchTooltip.
export function Tooltip(props: Readonly<TooltipProps>) {
  return <TouchTooltip {...props} />;
}
