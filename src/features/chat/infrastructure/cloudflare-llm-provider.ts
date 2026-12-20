import { z } from "zod";
import {
  parseModelOutput,
  type LlmProvider,
  type LlmRequest,
  type LlmResult,
  type TokenUsage,
} from "../application/llm-provider";

export const CLOUDFLARE_DEFAULT_MODEL = "@cf/openai/gpt-oss-120b";
export const CLOUDFLARE_TIMEOUT_MS = 20_000;

const HTTP_RATE_LIMITED = 429;
const API_BASE = "https://api.cloudflare.com/client/v4/accounts";

export type CloudflareConfig = {
  accountId: string;
  apiToken: string;
  model: string;
  // Injectable for tests.
  fetch?: typeof fetch;
  timeoutMs?: number;
};

const usageSchema = z
  .object({
    prompt_tokens: z.number().optional(),
    completion_tokens: z.number().optional(),
    input_tokens: z.number().optional(),
    output_tokens: z.number().optional(),
  })
  .optional();

// Workers AI answers in the shape of the model family: plain `response`, chat `choices`, or the
// `output` list of the Responses API (gpt-oss). All three are read.
const resultSchema = z.object({
  response: z.string().nullish(),
  choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).optional(),
  output: z
    .array(
      z.object({
        content: z.array(z.object({ text: z.string().optional() })).optional(),
      }),
    )
    .optional(),
  usage: usageSchema,
});

const envelopeSchema = z.object({ success: z.boolean(), result: resultSchema });

function textOf(result: z.infer<typeof resultSchema>): string | null {
  if (typeof result.response === "string") return result.response;
  const chat = result.choices?.[0]?.message.content;
  if (typeof chat === "string") return chat;
  const parts = result.output?.flatMap((item) => item.content ?? []).map((part) => part.text ?? "");
  return parts && parts.length > 0 ? parts.join("") : null;
}

function usageOf(result: z.infer<typeof resultSchema>): TokenUsage {
  const usage = result.usage;
  return {
    inputTokens: usage?.prompt_tokens ?? usage?.input_tokens ?? 0,
    outputTokens: usage?.completion_tokens ?? usage?.output_tokens ?? 0,
  };
}

// The token is only sent to Cloudflare and never appears in a result or an error.
export function createCloudflareLlmProvider(config: CloudflareConfig): LlmProvider {
  const doFetch = config.fetch ?? fetch;
  const timeoutMs = config.timeoutMs ?? CLOUDFLARE_TIMEOUT_MS;
  const url = `${API_BASE}/${encodeURIComponent(config.accountId)}/ai/run/${config.model}`;

  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      let response: Response;
      try {
        response = await doFetch(url, {
          method: "POST",
          headers: {
            authorization: `Bearer ${config.apiToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            messages: [
              { role: "system", content: request.system },
              { role: "user", content: request.prompt },
            ],
            max_tokens: request.maxOutputTokens,
            response_format: {
              type: "json_schema",
              json_schema: z.toJSONSchema(request.schema),
            },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        const timedOut = error instanceof DOMException && error.name === "TimeoutError";
        return { status: timedOut ? "timeout" : "unavailable" };
      }

      if (response.status === HTTP_RATE_LIMITED) return { status: "rate-limited" };
      if (!response.ok) return { status: "unavailable" };

      const envelope = envelopeSchema.safeParse(await response.json().catch(() => null));
      if (!envelope.success || !envelope.data.success) return { status: "invalid-output" };

      const text = textOf(envelope.data.result);
      if (text === null) return { status: "invalid-output" };

      const parsed = parseModelOutput(text, request.schema);
      if (!parsed.ok) return { status: "invalid-output" };
      return { status: "ok", value: parsed.value, usage: usageOf(envelope.data.result) };
    },
  };
}
