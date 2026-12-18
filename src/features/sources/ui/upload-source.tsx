"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";

const PDF_MIME_TYPE = "application/pdf";

export type UploadActionResult<T> = ({ ok: true } & T) | { ok: false; message: string };

type UploadSourceProps = {
  notebookId: string;
  start: (input: {
    notebookId: string;
    fileName: string;
    sizeBytes: number;
  }) => Promise<UploadActionResult<{ sourceId: string; uploadUrl: string }>>;
  complete: (sourceId: string) => Promise<UploadActionResult<object>>;
};

const TRAINING_NOTICE =
  "Hinweis: Beim kostenlosen KI-Anbieter können hochgeladene Inhalte zum Training verwendet werden. Lade nichts Vertrauliches hoch.";
const UPLOAD_FAILED =
  "Der Upload hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.";

export function UploadSource({ notebookId, start, complete }: Readonly<UploadSourceProps>) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const started = await start({ notebookId, fileName: file.name, sizeBytes: file.size });
      if (!started.ok) {
        setError(started.message);
        return;
      }

      // Even a failed transfer is reported to the server, which then removes the empty source.
      const transfer = await fetch(started.uploadUrl, {
        method: "PUT",
        headers: { "content-type": PDF_MIME_TYPE },
        body: file,
      }).catch(() => null);
      const completed = await complete(started.sourceId);
      if (!completed.ok) setError(completed.message);
      else if (!transfer?.ok) setError(UPLOAD_FAILED);
      router.refresh();
    } catch {
      setError(UPLOAD_FAILED);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept={PDF_MIME_TYPE}
        className="sr-only"
        aria-label="PDF auswählen"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Wird hochgeladen …" : "+ PDF hochladen"}
      </Button>
      <p className="text-muted-foreground text-xs">{TRAINING_NOTICE}</p>
      {error && <FormMessage>{error}</FormMessage>}
    </div>
  );
}
