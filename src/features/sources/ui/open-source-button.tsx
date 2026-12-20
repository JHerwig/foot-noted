"use client";

import { OpenInViewerButton } from "@/shared/viewer/open-in-viewer-button";
import { SourceName } from "./source-name";

const FIRST_PAGE = 1;

// Only a processed source has a file the viewer can show.
export function OpenSourceButton({
  sourceId,
  name,
  openable,
}: Readonly<{ sourceId: string; name: string; openable: boolean }>) {
  if (!openable) return <SourceName name={name} />;

  return (
    <OpenInViewerButton
      request={{ sourceId, name, page: FIRST_PAGE, quote: null }}
      className="flex-1"
    >
      <SourceName name={name} />
    </OpenInViewerButton>
  );
}
