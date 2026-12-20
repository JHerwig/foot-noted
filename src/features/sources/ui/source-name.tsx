"use client";

import { useLayoutEffect, useRef } from "react";

const MAX_NAME_LINES = 2;

// A name that would need a third line gets a smaller font instead, so the card stays compact.
export function SourceName({ name }: Readonly<{ name: string }>) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () => {
      delete element.dataset.compact;
      const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight);
      if (element.scrollHeight > lineHeight * MAX_NAME_LINES + 1) element.dataset.compact = "";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  return (
    <span ref={ref} className="min-w-0 flex-1 font-medium break-words data-compact:text-[0.875em]">
      {name}
    </span>
  );
}
