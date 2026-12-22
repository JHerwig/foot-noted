import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ACCESS_NAMES } from "@/features/access";
import { getNotebook, NotebookWorkspace } from "@/features/notebooks";
import { ChatPanel, createSupabaseHistoryReader, forDisplay, loadHistory } from "@/features/chat";
import {
  getSourceSizes,
  getStorageUsage,
  listSources,
  notebookStorageUsage,
  SourcesPanel,
  type SourcesMode,
  viewableSources,
  ViewerPane,
} from "@/features/sources";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getAccessChoiceFor } from "@lib/access";
import { hasAccessAfterFailure } from "@lib/llm";
import { getNotebookRepository, ownerOfNotebook } from "@lib/notebooks";
import { protectPrivateArea, sessionConfig } from "@lib/session";
import { getSourceReader, getSourceSizeReader, getUploadContext } from "@lib/sources";
import {
  askAction,
  chooseAccessAction,
  clearHistoryAction,
  completeUploadAction,
  deleteSourceAction,
  retryAction,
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

  // The files of the shared demo count for its owner, whoever works in it.
  const ownerId = await ownerOfNotebook(user, notebookId);
  const canSwitchAccess = await hasAccessAfterFailure(user);
  const accessChoice = await getAccessChoiceFor(user);
  const totalUsage = await getStorageUsage(ownerId, getUploadContext(ownerId));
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

  const history = await loadHistory(notebookId, {
    history: createSupabaseHistoryReader(await sessionConfig()),
  });
  if (history.status === "unavailable") {
    return (
      <Page title={result.notebook.name}>
        <LoadError>Der Verlauf konnte nicht geladen werden.</LoadError>
      </Page>
    );
  }

  return (
    <NotebookWorkspace
      name={result.notebook.name}
      sourceCount={sources.sources.length}
      demoKind={result.notebook.demoKind}
      viewer={<ViewerPane />}
      chat={
        <ChatPanel
          sources={viewableSources(sources.sources).map(({ id, name }) => ({ id, name }))}
          initialExchanges={history.exchanges.map((exchange) => ({
            ...exchange,
            result: forDisplay(exchange.result),
          }))}
          ask={askAction.bind(null, notebookId)}
          clear={clearHistoryAction.bind(null, notebookId)}
          retry={retryAction.bind(null, notebookId)}
          canSwitchAccess={canSwitchAccess}
          providerNames={ACCESS_NAMES}
          accessChoice={accessChoice ? { ...accessChoice, choose: chooseAccessAction } : undefined}
        />
      }
      sourcesEdit={sourcesPanel("edit")}
      sourcesView={sourcesPanel("view")}
    />
  );
}
