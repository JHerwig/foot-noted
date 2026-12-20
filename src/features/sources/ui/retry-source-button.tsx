"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RetryIconButton } from "@/shared/ui/retry-icon-button";
import type { UploadActionResult } from "./upload-source";

type RetrySourceButtonProps = {
  sourceId: string;
  retry: (sourceId: string) => Promise<UploadActionResult<object>>;
};

// An icon button, the label is its tooltip and its accessible name. Starts the processing of a
// failed source again. The list shows the new state after a refresh,
// and keeps refreshing by itself while the source is processing.
export function RetrySourceButton({ sourceId, retry }: Readonly<RetrySourceButtonProps>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function run() {
    setMessage(null);
    startTransition(async () => {
      const result = await retry(sourceId);
      if (!result.ok) setMessage(result.message);
      router.refresh();
    });
  }

  return (
    <>
      <RetryIconButton onClick={run} disabled={pending} />
      {message ? (
        <p role="alert" className="text-destructive basis-full text-xs">
          {message}
        </p>
      ) : null}
    </>
  );
}
