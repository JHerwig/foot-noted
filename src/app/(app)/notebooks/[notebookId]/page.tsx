import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getNotebook, NotebookWorkspace } from "@/features/notebooks";
import { ChatPanel } from "@/features/chat";
import {
  getSourceSizes,
  getStorageUsage,
  listSources,
  notebookStorageUsage,
  SourcesPanel,
  type SourcesMode,
  viewableSources,
} from "@/features/sources";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getNotebookRepository } from "../../../_lib/notebooks";
import { protectPrivateArea } from "../../../_lib/session";
import { getSourceReader, getSourceSizeReader, getUploadContext } from "../../../_lib/sources";
import {
  askAction,
  completeUploadAction,
  deleteSourceAction,
  retrySourceAction,
  startUploadAction,
} from "./actions";

export const metadata: Metadata = { title: "Notebook" };

export default async function NotebookPage({
  params,
}: Readonly<{ params: Promise<{ notebookId: string }> }>) {
  const user = await protectPrivateArea();
  const { notebookId } = await params;
  const result = await getNotebook(notebookId, { notebooks: await getNotebookRepository() });

  if (result.status === "not-found") notFound();
  if (result.status === "unavailable") {
    return (
      <Page title="Notebook">
        <LoadError>Das Notebook konnte nicht geladen werden.</LoadError>
      </Page>
    );
  }
  const sources = await listSources(notebookId, { sources: await getSourceReader() });
  if (sources.status === "unavailable") {
    return (
      <Page title={result.notebook.name}>
        <LoadError>Die Quellen konnten nicht geladen werden.</LoadError>
      </Page>
    );
  }

  const totalUsage = await getStorageUsage(user.id, getUploadContext(user.id));
  const sizes = await getSourceSizes(notebookId, { sizes: await getSourceSizeReader() });
  const usage = notebookStorageUsage(totalUsage, sizes);

  const sourcesPanel = (mode: SourcesMode) => (
    <SourcesPanel
      notebookId={notebookId}
      sources={sources.sources}
      mode={mode}
      usage={usage}
      sizes={sizes}
      start={startUploadAction}
      complete={completeUploadAction}
      retry={retrySourceAction}
      remove={deleteSourceAction}
    />
  );

  return (
    <NotebookWorkspace
      name={result.notebook.name}
      sourceCount={sources.sources.length}
      chat={
        <ChatPanel
          sources={viewableSources(sources.sources).map(({ id, name }) => ({ id, name }))}
          ask={askAction.bind(null, notebookId)}
        />
      }
      sourcesEdit={sourcesPanel("edit")}
      sourcesView={sourcesPanel("view")}
    />
  );
}
