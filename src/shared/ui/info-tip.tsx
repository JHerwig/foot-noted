"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import { Tooltip } from "@/shared/ui/tooltip";

type InfoTipProps = {
  // Accessible name of the icon button.
  label: string;
  content: string;
};

// A 44 px icon button that explains something on hover, focus, click and tap. The click opens the
// tooltip explicitly because touch screens have neither hover nor focus on a button. The parent
// positions it, e.g. inside an input field.
export function InfoTip({ label, content }: Readonly<InfoTipProps>) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <Tooltip content={content} contentId={contentId} open={open} onOpenChange={setOpen}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={contentId}
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <Info aria-hidden className="size-4" />
      </button>
    </Tooltip>
  );
}
