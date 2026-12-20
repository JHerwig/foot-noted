import { z } from "zod";
import { termsFromQuestion } from "../domain/search-query";
import type { LlmProvider } from "./llm-provider";

const MAX_UNDERSTOOD_LENGTH = 300;
const MAX_MODEL_TERMS = 30;
const MAX_OUTPUT_TOKENS = 400;

const rewriteSchema = z.object({
  understood: z.string().trim().min(1).max(MAX_UNDERSTOOD_LENGTH),
  terms: z.array(z.string()).max(MAX_MODEL_TERMS),
});

const SYSTEM_PROMPT = `Du bereitest eine Volltextsuche in PDF-Dokumenten vor. Du bekommst eine Frage eines Users.
Antworte ausschließlich mit JSON der Form {"understood": string, "terms": string[]}.
- "understood": die Frage knapp und eindeutig formuliert, in der Sprache der Frage.
- "terms": 6 bis 20 Suchbegriffe, die in einer Textstelle stehen würden, die die Frage beantwortet. Nimm Synonyme, Fachbegriffe und verwandte Wörter, und gib sie auf Deutsch und auf Englisch an, weil die Dokumente in beiden Sprachen vorliegen können. Einzelne Wörter oder kurze Wendungen, keine ganzen Sätze.`;

export type RewrittenQuestion =
  | { status: "ok"; understood: string; terms: string[]; rewritten: boolean }
  | { status: "not-configured" };

// Asks the model for search terms in the languages of the sources (ADR 0010). If it cannot
// deliver, the search uses the words of the question instead and says so, so that a provider
// outage makes the search worse but not impossible.
export async function rewriteQuestion(
  question: string,
  deps: { llm: LlmProvider },
): Promise<RewrittenQuestion> {
  const result = await deps.llm.generate({
    system: SYSTEM_PROMPT,
    prompt: question,
    schema: rewriteSchema,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  if (result.status === "ok") {
    return {
      status: "ok",
      understood: result.value.understood,
      terms: result.value.terms,
      rewritten: true,
    };
  }
  if (result.status === "not-configured") return { status: "not-configured" };
  return {
    status: "ok",
    understood: question,
    terms: termsFromQuestion(question),
    rewritten: false,
  };
}
