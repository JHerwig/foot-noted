import "server-only";
import { join } from "node:path";
import {
  createPdfExtractor,
  createSupabaseFileRemover,
  createSupabaseIndexStore,
  createSupabaseNotebookFiles,
  createSupabaseProcessingStore,
  createSupabaseSourceDownloader,
  createSupabaseSourceReader,
  createSupabaseSourceRepository,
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
      maxSourcesPerNotebook: limits.MAX_SOURCES_PER_NOTEBOOK,
    },
  };
}

export async function getSourceReader() {
  return createSupabaseSourceReader(await sessionConfig());
}

export function getSourceFileContext(ownerId: string) {
  const admin = getAdminClient();
  return {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    files: createSupabaseSourceDownloader(admin),
  };
}

const EXTRACT_WORKER_PATH = join(
  process.cwd(),
  "src/features/sources/infrastructure/extract-worker.ts",
);
const EXTRACT_TIMEOUT_MS = 30_000;
const EXTRACT_MAX_RSS_BYTES = megabytesToBytes(512);

export function getProcessingContext(ownerId: string) {
  const admin = getAdminClient();
  return {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    files: createSupabaseSourceDownloader(admin),
    store: createSupabaseProcessingStore(admin),
    index: createSupabaseIndexStore(admin),
    extractor: createPdfExtractor({
      workerPath: EXTRACT_WORKER_PATH,
      maxPages: getUploadLimits().MAX_PAGES,
      timeoutMs: EXTRACT_TIMEOUT_MS,
      maxRssBytes: EXTRACT_MAX_RSS_BYTES,
    }),
  };
}

export function getNotebookFileServices() {
  const admin = getAdminClient();
  return {
    lister: createSupabaseNotebookFiles(admin),
    remover: createSupabaseFileRemover(admin),
  };
}
