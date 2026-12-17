import { z } from "zod";
import {
  parseModelOutput,
  type LlmProvider,
  type LlmRequest,
  type LlmResult,
} from "../application/llm-provider";
import { postJson } from "./llm-http";

export const CLAUDE_DEFAULT_MODEL = "claude-sonnet-5-5";
export const CLAUDE_TIMEOUT_MS = 30_000;

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";

export type ClaudeConfig = {
  apiKey: string;
  model?: string;
  // Injectable for tests.
  fetch?: typeof fetch;
  timeoutMs?: number;
};

const messageSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z
    .object({ input_tokens: z.number().optional(), output_tokens: z.number().optional() })
    .optional(),
});

// The model is told the schema in the system prompt. Whatever it answers is validated again
// (ADR 0011), like the answers of every other provider.
function systemPromptFor<T>(request: LlmRequest<T>): string {
  return `${request.system}\n\nAntworte ausschließlich mit einem JSON-Objekt nach diesem JSON Schema, ohne weiteren Text:\n${JSON.stringify(z.toJSONSchema(request.schema))}`;
}

// The key of the user is only sent to Anthropic and never appears in a result or an error. A key
// the API refuses is reported as such, so that the next one the user may use can be tried.
export function createClaudeLlmProvider(config: ClaudeConfig): LlmProvider {
  const doFetch = config.fetch ?? fetch;

  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      const outcome = await postJson({
        url: MESSAGES_URL,
        headers: { "x-api-key": config.apiKey, "anthropic-version": API_VERSION },
        body: {
          model: config.model ?? CLAUDE_DEFAULT_MODEL,
          max_tokens: request.maxOutputTokens,
          system: systemPromptFor(request),
          messages: [{ role: "user", content: request.prompt }],
        },
        timeoutMs: config.timeoutMs ?? CLAUDE_TIMEOUT_MS,
        fetch: doFetch,
      });
      if (!outcome.ok) return { status: outcome.failure };

      const message = messageSchema.safeParse(outcome.json);
      if (!message.success) return { status: "invalid-output" };
      const text = message.data.content
        .filter((part) => part.type === "text")
        .map((part) => part.text ?? "")
        .join("");

      const parsed = parseModelOutput(text, request.schema);
      if (!parsed.ok) return { status: "invalid-output" };
      return {
        status: "ok",
        value: parsed.value,
        usage: {
          inputTokens: message.data.usage?.input_tokens ?? 0,
          outputTokens: message.data.usage?.output_tokens ?? 0,
        },
      };
    },
  };
}
