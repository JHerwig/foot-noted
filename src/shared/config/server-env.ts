import "server-only";
import {
  parseGroqEnv,
  parseKeysEnv,
  parseLlmEnv,
  parseLlmSelectionEnv,
  parsePlaceholderUserEnv,
  parseRateLimitEnv,
  parseRegistrationEnv,
  parseServerEnv,
  parseUploadLimitsEnv,
  type GroqEnv,
  type KeysEnv,
  type LlmEnv,
  type LlmSelectionEnv,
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

export function getLlmEnv(): LlmEnv {
  return parseLlmEnv(process.env);
}

export function getKeysEnv(): KeysEnv {
  return parseKeysEnv(process.env);
}

export function getGroqEnv(): GroqEnv {
  return parseGroqEnv(process.env);
}

export function getLlmSelection(): LlmSelectionEnv {
  return parseLlmSelectionEnv(process.env);
}
