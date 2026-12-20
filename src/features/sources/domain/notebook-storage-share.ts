export type NotebookStorageShare = { usedBytes: number; maxBytes: number };

// The quota counts over all notebooks of a user, but a notebook only shows its own sources. What
// the user's other notebooks occupy is taken off the limit, so the notebook shows how much it can
// still use.
export function notebookStorageShare(input: {
  totalUsedBytes: number;
  notebookBytes: number;
  quotaBytes: number;
}): NotebookStorageShare {
  const otherBytes = Math.max(0, input.totalUsedBytes - input.notebookBytes);
  return {
    usedBytes: input.notebookBytes,
    maxBytes: Math.max(0, input.quotaBytes - otherBytes),
  };
}
