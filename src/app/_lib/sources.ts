import "server-only";
import { join } from "node:path";
import {
  createPdfExtractor,
  createSupabaseFileRemover,
  createSupabaseIndexStore,
  createSupabaseNotebookFiles,
  createSupabaseProcessingStore,
  createSupabaseRetryStore,
  createSupabaseSourceDownloader,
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

export function getSourceFileContext(ownerId: string) {
  const admin = getAdminClient();
  return {
    ownerId,
    sources: createSupabaseSourceRepository(admin),
    files: createSupabaseSourceDownloader(admin),
  };
}

const EXTRACT_WORKER_PATH = join(process.cwd(), ".generated/extract-worker.mjs");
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
      onWorkerCrash: (diagnostic) => console.error("PDF extraction worker crashed:", diagnostic),
    }),
  };
}

// A retry only puts the source back to "processing". The run itself uses the processing context.
export function getRetryContext(ownerId: string) {
  return {
    ownerId,
    sources: createSupabaseSourceRepository(getAdminClient()),
    retry: createSupabaseRetryStore(getAdminClient()),
  };
}

export function getNotebookFileServices() {
  const admin = getAdminClient();
  return {
    lister: createSupabaseNotebookFiles(admin),
    remover: createSupabaseFileRemover(admin),
  };
}
