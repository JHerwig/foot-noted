"use server";

import { after } from "next/server";
import { z } from "zod";
import {
  completeMessage,
  completeUpload,
  processAndIndexSource,
  retryMessage,
  retrySource,
  startMessage,
  startUpload,
  type UploadActionResult,
} from "@/features/sources";
import {
  getMaxFileMb,
  getProcessingContext,
  getRetryContext,
  getUploadContext,
} from "../../../_lib/sources";
import { protectPrivateArea } from "../../../_lib/session";

const INVALID_REQUEST = "Die Anfrage war ungültig. Bitte versuche es erneut.";

// Client input is untrusted, even though it comes from our own form.
const startInput = z.object({
  notebookId: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
});

export async function startUploadAction(
  input: unknown,
): Promise<UploadActionResult<{ sourceId: string; uploadUrl: string }>> {
  const user = await protectPrivateArea();
  const parsed = startInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: INVALID_REQUEST };

  const result = await startUpload(parsed.data, getUploadContext(user.id));
  if (result.status === "ready-to-upload") {
    return { ok: true, sourceId: result.sourceId, uploadUrl: result.uploadUrl };
  }
  return { ok: false, message: startMessage(result, getMaxFileMb()) };
}

export async function completeUploadAction(sourceId: unknown): Promise<UploadActionResult<object>> {
  const user = await protectPrivateArea();
  if (typeof sourceId !== "string") return { ok: false, message: INVALID_REQUEST };

  const result = await completeUpload(sourceId, getUploadContext(user.id));
  if (result.status === "processing") {
    // The response must not wait for the extraction, which can take up to its time limit.
    after(() => processAndIndexSource(sourceId, getProcessingContext(user.id)));
    return { ok: true };
  }
  return { ok: false, message: completeMessage(result, getMaxFileMb()) };
}

export async function retrySourceAction(sourceId: unknown): Promise<UploadActionResult<object>> {
  const user = await protectPrivateArea();
  if (typeof sourceId !== "string") return { ok: false, message: INVALID_REQUEST };

  const result = await retrySource(sourceId, getRetryContext(user.id));
  if (result.status === "restarted") {
    after(() => processAndIndexSource(sourceId, getProcessingContext(user.id)));
  }
  const message = retryMessage(result);
  return message ? { ok: false, message } : { ok: true };
}
