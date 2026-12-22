import type { z } from "zod";

export type LlmRequest<T> = {
  system: string;
  prompt: string;
  // What the model has to return. Every answer is validated against it, whatever the provider
  // promises (ADR 0011).
  schema: z.ZodType<T>;
  maxOutputTokens: number;
};

export type TokenUsage = { inputTokens: number; outputTokens: number };

export type LlmResult<T> =
  // `provider`: which access of the chain produced the answer, set where the chain is put together.
  | { status: "ok"; value: T; usage: TokenUsage; provider?: string }
  | { status: "rate-limited" }
  | { status: "timeout" }
  | { status: "unavailable" }
  // The provider refused the personal key of the user.
  | { status: "invalid-key" }
  // The key is valid, but its balance is used up.
  | { status: "no-credit" }
  // The shared pool of tokens for the key of the operator is used up.
  | { status: "pool-empty" }
  | { status: "invalid-output" }
  // No provider is set up in this installation.
  | { status: "not-configured" };

// Implemented per provider by the infrastructure layer, faked in tests. Never throws: every way
// a call can end is part of the result.
export type LlmProvider = {
  generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;
};

// Models often wrap JSON in a code fence or add a sentence around it.
const FENCE = /^```(?:json)?\s*([\s\S]*?)\s*```$/;

function jsonCandidate(text: string): string {
  const trimmed = text.trim();
  const fenced = FENCE.exec(trimmed)?.[1];
  if (fenced) return fenced;

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  return start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
}

// Turns the text a model returned into a value of the requested shape, or says it is not one.
export function parseModelOutput<T>(
  text: string,
  schema: z.ZodType<T>,
): { ok: true; value: T } | { ok: false } {
  try {
    const parsed = schema.safeParse(JSON.parse(jsonCandidate(text)));
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
  } catch {
    return { ok: false };
  }
}
