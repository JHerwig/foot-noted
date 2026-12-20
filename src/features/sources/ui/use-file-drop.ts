"use client";

import { useRef, useState, type DragEvent } from "react";

type FileDropOptions = {
  disabled: boolean;
  onFiles: (files: File[]) => void;
};

// Only files from the file explorer count, dragged text or links are left alone.
function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes("Files");
}

export function useFileDrop({ disabled, onFiles }: Readonly<FileDropOptions>) {
  const [dragging, setDragging] = useState(false);
  // dragenter and dragleave also fire for every child, so only the balance tells if the drag left.
  const depth = useRef(0);

  function reset() {
    depth.current = 0;
    setDragging(false);
  }

  const handlers = {
    onDragEnter(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      if (!disabled) setDragging(true);
    },
    onDragOver(event: DragEvent) {
      if (!carriesFiles(event)) return;
      // Without this the browser would open the file instead of handing it over.
      event.preventDefault();
      event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    },
    onDragLeave(event: DragEvent) {
      if (!carriesFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    },
    onDrop(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      reset();
      const files = Array.from(event.dataTransfer.files);
      if (!disabled && files.length > 0) onFiles(files);
    },
  };

  return { dragging, handlers };
}
