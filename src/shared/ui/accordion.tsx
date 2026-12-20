"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Badge, type BadgeTone } from "@/shared/ui/badge";

type AccordionProps = {
  title: string;
  // Shown as a badge next to the title, so it is known without opening the section.
  count: number;
  // What the section says at a glance: success, warning or danger.
  tone?: BadgeTone;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function Accordion({
  title,
  count,
  tone,
  defaultOpen = false,
  children,
}: Readonly<AccordionProps>) {
  const panelId = useId();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="border-line bg-card rounded-lg border">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
          className="focus-visible:ring-ring flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-medium outline-none focus-visible:ring-2"
        >
          <span className="flex items-center gap-2">
            {title}
            <Badge tone={tone}>{count}</Badge>
          </span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
          />
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="border-line border-t p-3">
        {children}
      </div>
    </section>
  );
}
