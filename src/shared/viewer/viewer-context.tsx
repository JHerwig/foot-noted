"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

// What the viewer shows. `quote` is the text to mark on the page, if there is one.
export type ViewerTarget = {
  sourceId: string;
  name: string;
  page: number;
  quote: string | null;
  // A new request for the same place still jumps back to it, e.g. after paging away.
  requestId: number;
};

export type OpenRequest = Omit<ViewerTarget, "requestId">;

type ViewerContextValue = {
  target: ViewerTarget | null;
  open: (request: OpenRequest) => void;
  close: () => void;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);

// `onOpen` lets the page tidy up when the viewer takes over, e.g. close a sheet in front of it.
export function ViewerProvider({
  children,
  onOpen,
}: Readonly<{ children: React.ReactNode; onOpen?: () => void }>) {
  const [target, setTarget] = useState<ViewerTarget | null>(null);
  const open = useCallback(
    (request: OpenRequest) => {
      setTarget((current) => ({ ...request, requestId: (current?.requestId ?? 0) + 1 }));
      onOpen?.();
    },
    [onOpen],
  );
  const close = useCallback(() => setTarget(null), []);
  const value = useMemo(() => ({ target, open, close }), [target, open, close]);

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

export function useViewer(): ViewerContextValue {
  const value = useOptionalViewer();
  if (!value) throw new Error("useViewer needs a ViewerProvider");
  return value;
}

// For parts that also work outside of the notebook screen, e.g. a source list without a viewer.
export function useOptionalViewer(): ViewerContextValue | null {
  return useContext(ViewerContext);
}
