import "server-only";
import { createSupabaseAccountGateway, createSupabaseAccountRemovalGateway } from "@/features/auth";
import { getAdminClient } from "./supabase-admin";

export function getAccountGateway() {
  return createSupabaseAccountGateway(getAdminClient());
}

export function getAccountRemovalGateway() {
  return createSupabaseAccountRemovalGateway(getAdminClient());
}
