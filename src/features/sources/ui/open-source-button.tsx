"use client";

import { useOptionalViewer } from "@/shared/viewer/viewer-context";
import { SourceName } from "./source-name";

const FIRST_PAGE = 1;

// Only a processed source has a file the viewer can show.
export function OpenSourceButton({
  sourceId,
  name,
  openable,
}: Readonly<{ sourceId: string; name: string; openable: boolean }>) {
  const viewer = useOptionalViewer();
  if (!openable || !viewer) return <SourceName name={name} />;

  return (
    <button
      type="button"
      className="focus-visible:ring-ring min-h-11 min-w-0 flex-1 text-left underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
      onClick={() => viewer.open({ sourceId, name, page: FIRST_PAGE, quote: null })}
    >
      <SourceName name={name} />
    </button>
  );
}
