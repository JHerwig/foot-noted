"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import {
  answerQuestion,
  clearHistory,
  createSupabaseAgentPreference,
  isAgentId,
  contextOf,
  createSupabaseHistoryReader,
  createSupabaseHistoryWriter,
  forDisplay,
  isStorable,
  loadHistory,
  retryExchange,
  type RetryResult,
  createSupabaseNotebookSources,
  createSupabasePageTextReader,
  createSupabaseSourceSearcher,
  type AgentId,
  type AnswerQuestionResult,
  type LlmProvider,
  type AskOutcome,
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
import { getAgentState } from "../../../_lib/agents";
import { getLlmProviderFor } from "../../../_lib/llm";
import { ownerOfNotebook, ownerOfSource } from "../../../_lib/notebooks";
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

  const ownerId = await ownerOfNotebook(user, parsed.data.notebookId);
  const result = await startUpload(parsed.data, getUploadContext(ownerId));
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

  const ownerId = await ownerOfSource(user, sourceId);
  const result = await completeUpload(sourceId, getUploadContext(ownerId));
  if (result.status === "processing") {
    // The response must not wait for the extraction, which can take up to its time limit.
    after(() => processAndIndexSource(sourceId, getProcessingContext(ownerId)));
    return { ok: true };
  }
  return { ok: false, message: completeMessage(result, getMaxFileMb()) };
}

export async function retrySourceAction(sourceId: unknown): Promise<UploadActionResult<object>> {
  const user = await protectPrivateArea();
  if (typeof sourceId !== "string") return { ok: false, message: INVALID_REQUEST };

  const ownerId = await ownerOfSource(user, sourceId);
  const result = await retrySource(sourceId, getRetryContext(ownerId));
  if (result.status === "restarted") {
    after(() => processAndIndexSource(sourceId, getProcessingContext(ownerId)));
  }
  const message = retryMessage(result);
  return message ? { ok: false, message } : { ok: true };
}

const DELETE_FAILED =
  "Die Quelle konnte nicht gelöscht werden. Bitte versuche es in einem Moment erneut.";

export async function deleteSourceAction(sourceId: unknown): Promise<ConfirmDeleteState> {
  const user = await protectPrivateArea();
  if (typeof sourceId !== "string") return { formError: INVALID_REQUEST };

  const ownerId = await ownerOfSource(user, sourceId);
  const { sources, storage } = getUploadContext(ownerId);
  const result = await deleteSource(sourceId, { ownerId, sources, storage });
  // A source that is already gone is what the user wanted.
  if (result.status === "unavailable") return { formError: DELETE_FAILED };
  revalidatePath(ROUTES.notebooks, "layout");
  return { done: true };
}

const NOT_A_QUESTION: AnswerQuestionResult = { status: "invalid-question" };
const NO_ACCESS: AnswerQuestionResult = { status: "no-access" };
const CLEAR_FAILED =
  "Der Verlauf konnte nicht gelöscht werden. Bitte versuche es in einem Moment erneut.";

async function answerDependencies(llm: LlmProvider) {
  const config = await sessionConfig();
  return {
    config,
    deps: {
      llm,
      sources: createSupabaseNotebookSources(config),
      searcher: createSupabaseSourceSearcher(config),
      pages: createSupabasePageTextReader(config),
    },
  };
}

export async function askAction(notebookId: unknown, question: unknown): Promise<AskOutcome> {
  const user = await protectPrivateArea();
  if (typeof notebookId !== "string" || typeof question !== "string") {
    return { result: NOT_A_QUESTION, exchangeId: null };
  }

  const ownerId = await ownerOfNotebook(user, notebookId);
  const llm = await getLlmProviderFor(user);
  if (!llm) return { result: NO_ACCESS, exchangeId: null };

  const { config, deps } = await answerDependencies(llm);
  const history = await loadHistory(notebookId, { history: createSupabaseHistoryReader(config) });
  const result = await answerQuestion(
    {
      notebookId,
      question,
      history: history.status === "ok" ? contextOf(history.exchanges) : [],
    },
    deps,
  );
  if (!isStorable(result)) return { result, exchangeId: null };

  try {
    const exchangeId = await createSupabaseHistoryWriter(getAdminClient()).append(
      notebookId,
      ownerId,
      question.trim(),
      result,
    );
    return { result: forDisplay(result), exchangeId };
  } catch {
    // The answer is still shown; it is only missing from the history after a reload.
    return { result: forDisplay(result), exchangeId: null };
  }
}

export async function retryAction(notebookId: unknown, exchangeId: unknown): Promise<RetryResult> {
  const user = await protectPrivateArea();
  if (typeof notebookId !== "string" || typeof exchangeId !== "string") {
    return { status: "not-found" };
  }

  const ownerId = await ownerOfNotebook(user, notebookId);
  const llm = await getLlmProviderFor(user);
  if (!llm) return { status: "unavailable" };

  const { config, deps } = await answerDependencies(llm);
  const reader = createSupabaseHistoryReader(config);
  const writer = createSupabaseHistoryWriter(getAdminClient());
  const outcome = await retryExchange(
    { notebookId, exchangeId, ownerId },
    {
      history: { list: (id) => reader.list(id), replace: (...args) => writer.replace(...args) },
      answer: (question, context) =>
        answerQuestion({ notebookId, question, history: context }, deps),
    },
  );
  return outcome.status === "retried" && isStorable(outcome.result)
    ? { status: "retried", result: forDisplay(outcome.result) }
    : outcome;
}

export async function clearHistoryAction(notebookId: unknown): Promise<ConfirmDeleteState> {
  const user = await protectPrivateArea();
  if (typeof notebookId !== "string") return { formError: INVALID_REQUEST };

  const ownerId = await ownerOfNotebook(user, notebookId);
  const outcome = await clearHistory(notebookId, ownerId, {
    history: createSupabaseHistoryWriter(getAdminClient()),
  });
  return outcome === "cleared" ? { done: true } : { formError: CLEAR_FAILED };
}

// The client only names the agent. Whether the user may use it is decided here.
export async function selectAgentAction(agent: unknown): Promise<{ ok: boolean }> {
  const user = await protectPrivateArea();
  if (!isAgentId(agent)) return { ok: false };

  const state = await getAgentState(user);
  if (!state.agents.some((option) => option.id === agent && option.available)) return { ok: false };

  try {
    await createSupabaseAgentPreference(getAdminClient()).set(user.id, agent satisfies AgentId);
  } catch {
    return { ok: false };
  }
  revalidatePath(ROUTES.notebooks, "layout");
  return { ok: true };
}
