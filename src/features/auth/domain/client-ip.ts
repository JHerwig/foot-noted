export const UNKNOWN_CLIENT_IP = "unknown";

// Vercel sets x-forwarded-for and puts the real client first (ADR 0008). Without it, every
// request shares one bucket, which errs on the side of limiting too much.
export function clientIpFrom(forwardedFor: string | null): string {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first ? first : UNKNOWN_CLIENT_IP;
}
