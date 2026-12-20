"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import {
  answerQuestion,
  clearHistory,
  contextOf,
  createSupabaseHistoryReader,
  createSupabaseHistoryWriter,
  forDisplay,
  isStorable,
  loadHistory,
  createSupabaseNotebookSources,
  createSupabasePageTextReader,
  createSupabaseSourceSearcher,
  type AnswerQuestionResult,
} from "@/features/chat";
import { z } from "zod";
import {
  completeMessage,
  completeUpload,
  deleteSource,
  processAndIndexSource,
  retryMessage,
  retrySource,
  startMessage,
  startUpload,
  type UploadActionResult,
} from "@/features/sources";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import { ROUTES } from "@/shared/config/routes";
import {
  getMaxFileMb,
  getProcessingContext,
  getRetryContext,
  getUploadContext,
} from "../../../_lib/sources";
import { getLlmProvider } from "../../../_lib/llm";
import { getAdminClient } from "../../../_lib/supabase-admin";
import { protectPrivateArea, sessionConfig } from "../../../_lib/session";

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
  const message = startMessage(result, getMaxFileMb());
  return result.status === "quota-exceeded"
    ? { ok: false, message, reason: "quota-exceeded" }
    : { ok: false, message };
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

const DELETE_FAILED =
  "Die Quelle konnte nicht gelöscht werden. Bitte versuche es in einem Moment erneut.";

export async function deleteSourceAction(sourceId: unknown): Promise<ConfirmDeleteState> {
  const user = await protectPrivateArea();
  if (typeof sourceId !== "string") return { formError: INVALID_REQUEST };

  const { sources, storage } = getUploadContext(user.id);
  const result = await deleteSource(sourceId, { ownerId: user.id, sources, storage });
  // A source that is already gone is what the user wanted.
  if (result.status === "unavailable") return { formError: DELETE_FAILED };
  revalidatePath(ROUTES.notebooks, "layout");
  return { done: true };
}

const NOT_A_QUESTION: AnswerQuestionResult = { status: "invalid-question" };
const CLEAR_FAILED =
  "Der Verlauf konnte nicht gelöscht werden. Bitte versuche es in einem Moment erneut.";

export async function askAction(
  notebookId: unknown,
  question: unknown,
): Promise<AnswerQuestionResult> {
  const user = await protectPrivateArea();
  if (typeof notebookId !== "string" || typeof question !== "string") return NOT_A_QUESTION;

  const config = await sessionConfig();
  const history = await loadHistory(notebookId, { history: createSupabaseHistoryReader(config) });
  const result = await answerQuestion(
    {
      notebookId,
      question,
      history: history.status === "ok" ? contextOf(history.exchanges) : [],
    },
    {
      llm: getLlmProvider(),
      sources: createSupabaseNotebookSources(config),
      searcher: createSupabaseSourceSearcher(config),
      pages: createSupabasePageTextReader(config),
    },
  );
  if (!isStorable(result)) return result;

  try {
    await createSupabaseHistoryWriter(getAdminClient()).append(
      notebookId,
      user.id,
      question.trim(),
      result,
    );
  } catch {
    // The answer is still shown; it is only missing from the history after a reload.
  }
  return forDisplay(result);
}

export async function clearHistoryAction(notebookId: unknown): Promise<ConfirmDeleteState> {
  const user = await protectPrivateArea();
  if (typeof notebookId !== "string") return { formError: INVALID_REQUEST };

  const outcome = await clearHistory(notebookId, user.id, {
    history: createSupabaseHistoryWriter(getAdminClient()),
  });
  return outcome === "cleared" ? { done: true } : { formError: CLEAR_FAILED };
}
