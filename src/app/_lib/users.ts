import "server-only";
import { createSupabaseUserDirectory } from "@/features/admin";
import { getAdminClient } from "./supabase-admin";

// Only called after `protectAdminArea()`.
export function getUserDirectory() {
  return createSupabaseUserDirectory(getAdminClient());
}
