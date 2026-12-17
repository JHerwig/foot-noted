import { z } from "zod";

const EMAIL_MAX_LENGTH = 254;

const emailSchema = z.email().max(EMAIL_MAX_LENGTH);

export type EmailResult = { ok: true; email: string | null } | { ok: false };

// The address is optional: an empty value removes it. It is not verified (yet).
export function parseOptionalEmail(raw: string): EmailResult {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, email: null };

  const parsed = emailSchema.safeParse(trimmed);
  return parsed.success ? { ok: true, email: parsed.data.toLowerCase() } : { ok: false };
}
