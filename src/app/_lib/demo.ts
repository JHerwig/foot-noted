import "server-only";
import { createSupabaseHistoryWriter } from "@/features/chat";
import type { DemoDeps } from "@/features/demo";
import { deleteNotebook } from "@/features/notebooks";
import {
  completeUpload,
  listNotebookFiles,
  processAndIndexSource,
  removeFiles,
  startUpload,
} from "@/features/sources";
import { getNotebookRepository } from "./notebooks";
import { getNotebookFileServices, getProcessingContext, getUploadContext } from "./sources";
import { getAdminClient } from "./supabase-admin";

const PDF_CONTENT_TYPE = "application/pdf";

// The demo documents take the same way as an upload from the browser, one after the other, so
// that they are ready when the notebook opens.
export async function getDemoDeps(ownerId: string): Promise<DemoDeps> {
  const notebooks = await getNotebookRepository();
  const { lister, remover } = getNotebookFileServices();

  return {
    notebooks: {
      create: async (name) => ({ id: (await notebooks.create(name)).id }),
      async discard(notebookId) {
        const files = await listNotebookFiles(notebookId, { ownerId, files: lister });
        await deleteNotebook(notebookId, { notebooks });
        if (files.status === "ok") await removeFiles(files.paths, remover);
      },
    },
    sources: {
      async importPdf(notebookId, fileName, bytes) {
        const upload = getUploadContext(ownerId);
        const started = await startUpload(
          { notebookId, fileName, sizeBytes: bytes.length },
          upload,
        );
        if (started.status !== "ready-to-upload") return null;

        const response = await fetch(started.uploadUrl, {
          method: "PUT",
          headers: { "content-type": PDF_CONTENT_TYPE },
          body: Buffer.from(bytes),
        });
        if (!response.ok) return null;

        const completed = await completeUpload(started.sourceId, upload);
        if (completed.status !== "processing") return null;
        const processed = await processAndIndexSource(
          started.sourceId,
          getProcessingContext(ownerId),
        );
        return processed.status === "ready" ? started.sourceId : null;
      },
    },
    history: {
      append: (notebookId, question, result) =>
        createSupabaseHistoryWriter(getAdminClient()).append(notebookId, ownerId, question, result),
    },
  };
}
