const HTTP_RATE_LIMITED = 429;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

export type HttpFailure = "rate-limited" | "timeout" | "unavailable" | "invalid-key";

export type PostOutcome = { ok: true; json: unknown } | { ok: false; failure: HttpFailure };

// What both HTTP providers share: one JSON request with a time limit, and how its failures map
// onto the results of the provider port. A body that is no JSON comes back as `null`, so that
// the caller treats it like any other answer it cannot use.
export async function postJson(request: {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
  fetch: typeof fetch;
}): Promise<PostOutcome> {
  let response: Response;
  try {
    response = await request.fetch(request.url, {
      method: "POST",
      headers: { ...request.headers, "content-type": "application/json" },
      body: JSON.stringify(request.body),
      signal: AbortSignal.timeout(request.timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    return { ok: false, failure: timedOut ? "timeout" : "unavailable" };
  }

  if (response.status === HTTP_RATE_LIMITED) return { ok: false, failure: "rate-limited" };
  if (response.status === HTTP_UNAUTHORIZED || response.status === HTTP_FORBIDDEN) {
    return { ok: false, failure: "invalid-key" };
  }
  if (!response.ok) return { ok: false, failure: "unavailable" };
  return { ok: true, json: await response.json().catch(() => null) };
}

// A key of the operator that is refused is a mistake in the setup, not something a user can fix,
// so it shows as an outage. Only a personal key counts as invalid.
export function operatorFailure(failure: HttpFailure): Exclude<HttpFailure, "invalid-key"> {
  return failure === "invalid-key" ? "unavailable" : failure;
}
