"use client";

import { useViewer } from "@/shared/viewer/viewer-context";

const FIRST_PAGE = 1;

// Only a processed source has a file the viewer can show.
export function OpenSourceButton({
  sourceId,
  name,
  openable,
}: Readonly<{ sourceId: string; name: string; openable: boolean }>) {
  const { open } = useViewer();
  if (!openable) return <span className="font-medium break-words">{name}</span>;

  return (
    <button
      type="button"
      className="focus-visible:ring-ring min-h-11 min-w-0 text-left font-medium break-words underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
      onClick={() => open({ sourceId, name, page: FIRST_PAGE, quote: null })}
    >
      {name}
    </button>
  );
}
