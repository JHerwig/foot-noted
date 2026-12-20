"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";
import {
  reportMessages,
  uploadInOrder,
  uploadingLabel,
  type FileUploadResult,
} from "./upload-queue";
import { useFileDrop } from "./use-file-drop";

const PDF_MIME_TYPE = "application/pdf";

// The reason lets the UI tell a full quota, which ends a whole selection, from a problem with
// just one file.
export type UploadFailureReason = "quota-exceeded";

export type UploadActionResult<T> =
  ({ ok: true } & T) | { ok: false; message: string; reason?: UploadFailureReason };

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
const DROP_HINT = "PDFs hier ablegen";
const UPLOAD_FAILED =
  "Der Upload hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.";

export function UploadSource({ notebookId, start, complete }: Readonly<UploadSourceProps>) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ finished: number; total: number } | null>(null);
  const [messages, setMessages] = useState<string[]>([]);

  async function transfer(file: File): Promise<FileUploadResult> {
    const started = await start({ notebookId, fileName: file.name, sizeBytes: file.size });
    if (!started.ok) {
      const status = started.reason === "quota-exceeded" ? "quota-exceeded" : "failed";
      return { status, message: started.message };
    }

    // Even a failed transfer is reported to the server, which then removes the empty source.
    const response = await fetch(started.uploadUrl, {
      method: "PUT",
      headers: { "content-type": PDF_MIME_TYPE },
      body: file,
    }).catch(() => null);
    const completed = await complete(started.sourceId);
    if (!completed.ok) return { status: "failed", message: completed.message };
    if (!response?.ok) return { status: "failed", message: UPLOAD_FAILED };
    return { status: "uploaded" };
  }

  async function uploadOne(file: File): Promise<FileUploadResult> {
    try {
      return await transfer(file);
    } catch {
      return { status: "failed", message: UPLOAD_FAILED };
    } finally {
      router.refresh();
    }
  }

  async function upload(files: File[]) {
    setProgress({ finished: 0, total: files.length });
    setMessages([]);
    try {
      const report = await uploadInOrder(files, uploadOne, (finished) =>
        setProgress({ finished, total: files.length }),
      );
      setMessages(reportMessages(report, files.length));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  const busy = progress !== null;
  const { dragging, handlers } = useFileDrop({
    disabled: busy,
    onFiles: (files) => void upload(files),
  });

  return (
    <div className="flex flex-col gap-2" {...handlers}>
      <input
        ref={input}
        type="file"
        accept={PDF_MIME_TYPE}
        multiple
        className="sr-only"
        aria-label="PDF auswählen"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length > 0) void upload(files);
        }}
      />
      <Button
        variant="outline"
        disabled={busy}
        data-dragging={dragging}
        className="data-[dragging=true]:border-primary data-[dragging=true]:bg-muted data-[dragging=true]:border-dashed"
        onClick={() => input.current?.click()}
      >
        {progress
          ? uploadingLabel(progress.finished, progress.total)
          : dragging
            ? DROP_HINT
            : "+ PDF hochladen"}
      </Button>
      <p className="text-muted-foreground text-xs">{TRAINING_NOTICE}</p>
      {messages.map((message) => (
        <FormMessage key={message}>{message}</FormMessage>
      ))}
    </div>
  );
}
