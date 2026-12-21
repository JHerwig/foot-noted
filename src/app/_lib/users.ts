import "server-only";
import { createSupabaseNotebookDirectory, createSupabaseUserDirectory } from "@/features/admin";
import { getAdminClient } from "./supabase-admin";

// Only called after `protectAdminArea()`.
export function getUserDirectory() {
  return createSupabaseUserDirectory(getAdminClient());
}

export function getNotebookDirectory() {
  return createSupabaseNotebookDirectory(getAdminClient());
}
