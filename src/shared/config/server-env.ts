import "server-only";
import {
  parsePlaceholderUserEnv,
  parseRateLimitEnv,
  parseRegistrationEnv,
  parseServerEnv,
  parseUploadLimitsEnv,
  type PlaceholderUserEnv,
  type UploadLimitsEnv,
  type ServerEnv,
} from "./env";

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}

export function getPlaceholderCredentials(): { email: string; password: string } {
  const env: PlaceholderUserEnv = parsePlaceholderUserEnv(process.env);
  return { email: env.PLACEHOLDER_USER_EMAIL, password: env.PLACEHOLDER_USER_PASSWORD };
}

export function getMaxAccounts(): number {
  return parseRegistrationEnv(process.env).MAX_ACCOUNTS;
}

export function getRateLimitScale(): number {
  return parseRateLimitEnv(process.env).RATE_LIMIT_SCALE;
}

export function getUploadLimits(): UploadLimitsEnv {
  return parseUploadLimitsEnv(process.env);
}
