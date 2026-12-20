"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";
import type { UploadActionResult } from "./upload-source";

const RETRY_LABEL = "Erneut versuchen";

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
      <Tooltip content={RETRY_LABEL}>
        <Button
          type="button"
          variant="outline"
          size="icon"
          // The pseudo-element reaches 8 px beyond each edge, so that the 1 px border and the pixel
          // snapping on dense screens still leave 44 px to tap (docs/ui-guidelines.md). The card keeps
          // more than 8 px between this button and the badge, so that the two never overlap.
          className="relative -my-2 size-9 rounded-full after:absolute after:-inset-2 after:content-['']"
          aria-label={RETRY_LABEL}
          disabled={pending}
          onClick={run}
        >
          <RotateCw aria-hidden />
        </Button>
      </Tooltip>
      {message ? (
        <p role="alert" className="text-destructive basis-full text-xs">
          {message}
        </p>
      ) : null}
    </>
  );
}
