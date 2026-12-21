import { z } from "zod";
import {
  parseModelOutput,
  type LlmProvider,
  type LlmRequest,
  type LlmResult,
} from "../application/llm-provider";
import { operatorFailure, postJson } from "./llm-http";

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";
export const GROQ_TIMEOUT_MS = 20_000;

const CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const SCHEMA_NAME = "answer";

export type GroqConfig = {
  apiKey: string;
  model: string;
  // Injectable for tests.
  fetch?: typeof fetch;
  timeoutMs?: number;
};

// Groq speaks the OpenAI chat completions format.
const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1),
  usage: z
    .object({ prompt_tokens: z.number().optional(), completion_tokens: z.number().optional() })
    .optional(),
});

// The key is only sent to Groq and never appears in a result or an error.
export function createGroqLlmProvider(config: GroqConfig): LlmProvider {
  const doFetch = config.fetch ?? fetch;
  const timeoutMs = config.timeoutMs ?? GROQ_TIMEOUT_MS;

  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      const outcome = await postJson({
        url: CHAT_COMPLETIONS_URL,
        headers: { authorization: `Bearer ${config.apiKey}` },
        body: {
          model: config.model,
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.prompt },
          ],
          max_completion_tokens: request.maxOutputTokens,
          response_format: {
            type: "json_schema",
            json_schema: { name: SCHEMA_NAME, schema: z.toJSONSchema(request.schema) },
          },
        },
        timeoutMs,
        fetch: doFetch,
      });
      if (!outcome.ok) return { status: operatorFailure(outcome.failure) };

      const completion = completionSchema.safeParse(outcome.json);
      const text = completion.success ? completion.data.choices[0]?.message.content : null;
      if (!completion.success || typeof text !== "string") return { status: "invalid-output" };

      const parsed = parseModelOutput(text, request.schema);
      if (!parsed.ok) return { status: "invalid-output" };
      return {
        status: "ok",
        value: parsed.value,
        usage: {
          inputTokens: completion.data.usage?.prompt_tokens ?? 0,
          outputTokens: completion.data.usage?.completion_tokens ?? 0,
        },
      };
    },
  };
}
