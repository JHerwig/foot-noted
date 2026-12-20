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
          // The pseudo-element grows the touch target to 44 px (docs/ui-guidelines.md) around the 36 px
          // button.
          className="relative -my-2 size-9 rounded-full after:absolute after:-inset-1 after:content-['']"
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
