"use client";

import { useOptionalViewer, type OpenRequest } from "./viewer-context";

const BUTTON_CLASSES =
  "focus-visible:ring-ring min-h-11 min-w-0 text-left underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none";

// Shows its content as a button that opens the place in the viewer. Without a viewer, e.g. in a
// component test, the content stays plain.
export function OpenInViewerButton({
  request,
  className = "",
  children,
}: Readonly<{ request: OpenRequest; className?: string; children: React.ReactNode }>) {
  const viewer = useOptionalViewer();
  if (!viewer) return <>{children}</>;

  return (
    <button
      type="button"
      className={`${BUTTON_CLASSES} ${className}`}
      onClick={() => viewer.open(request)}
    >
      {children}
    </button>
  );
}
