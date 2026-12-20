import "server-only";
import {
  createSupabaseSourceReader,
  createSupabaseSourceRepository,
  createSupabaseSourceSizeReader,
  createSupabaseSourceStorage,
  megabytesToBytes,
} from "@/features/sources";
import { getUploadLimits } from "@/shared/config/server-env";
import { sessionConfig } from "./session";
import { getAdminClient } from "./supabase-admin";

export function getMaxFileMb(): number {
  return getUploadLimits().MAX_FILE_MB;
}

// Everything that writes uses the secret key, and is only called after `protectPrivateArea()`.
export function getUploadContext(ownerId: string) {
  const admin = getAdminClient();
  const limits = getUploadLimits();
  return {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    storage: createSupabaseSourceStorage(admin),
    limits: {
      maxFileBytes: megabytesToBytes(limits.MAX_FILE_MB),
      maxUserStorageBytes: megabytesToBytes(limits.MAX_USER_STORAGE_MB),
    },
  };
}

export async function getSourceSizeReader() {
  return createSupabaseSourceSizeReader(await sessionConfig());
}

export async function getSourceReader() {
  return createSupabaseSourceReader(await sessionConfig());
}
