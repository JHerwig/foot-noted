import "server-only";
import { headers } from "next/headers";
import { clientIpFrom, createSupabaseRateLimitStore } from "@/features/auth";
import { getRateLimitScale } from "@/shared/config/server-env";
import { getAdminClient } from "./supabase-admin";

// The counters are not reachable through the Data API, so this runs with the secret key.
export function getRateLimitDeps() {
  return {
    store: createSupabaseRateLimitStore(getAdminClient()),
    now: () => new Date(),
    limitScale: getRateLimitScale(),
  };
}

export async function getClientIp(): Promise<string> {
  return clientIpFrom((await headers()).get("x-forwarded-for"));
}
