"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Tooltip } from "@/shared/ui/tooltip";

type TipButtonProps = Omit<ComponentProps<"button">, "type" | "onClick" | "aria-describedby"> & {
  content: ReactNode;
};

// A button that explains something on hover, focus, click and tap. The click opens the tooltip
// explicitly because touch screens have neither hover nor focus on a button. The caller sets the
// look, label and size of the target (docs/ui-guidelines.md: 44 px).
export function TipButton({ content, ...buttonProps }: Readonly<TipButtonProps>) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <Tooltip content={content} contentId={contentId} open={open} onOpenChange={setOpen}>
      <button
        type="button"
        aria-describedby={contentId}
        onClick={() => setOpen(true)}
        {...buttonProps}
      />
    </Tooltip>
  );
}
