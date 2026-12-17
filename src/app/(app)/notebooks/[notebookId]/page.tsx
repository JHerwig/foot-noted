import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getNotebook, NotebookWorkspace } from "@/features/notebooks";
import {
  AgentPicker,
  ChatPanel,
  createSupabaseHistoryReader,
  forDisplay,
  loadHistory,
} from "@/features/chat";
import { ApiKeyForm } from "@/features/keys";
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
import { removeClaudeKeyAction, saveClaudeKeyAction } from "../../profile/actions";
import { getAgentState } from "../../../_lib/agents";
import { getNotebookRepository, ownerOfNotebook } from "../../../_lib/notebooks";
import { protectPrivateArea, sessionConfig } from "../../../_lib/session";
import { getSourceReader, getSourceSizeReader, getUploadContext } from "../../../_lib/sources";
import {
  askAction,
  clearHistoryAction,
  completeUploadAction,
  deleteSourceAction,
  retryAction,
  retrySourceAction,
  selectAgentAction,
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

  const agentState = await getAgentState(user);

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
          agentPicker={
            <AgentPicker
              agents={agentState.agents}
              active={agentState.active}
              select={selectAgentAction}
              settings={{
                claude: (
                  <ApiKeyForm
                    providerLabel="Claude"
                    hint={agentState.keyHint}
                    save={saveClaudeKeyAction}
                    remove={removeClaudeKeyAction}
                  />
                ),
                "free-tier": (
                  <p className="text-sm">
                    Der Free Tier braucht keinen eigenen Key.{" "}
                    {agentState.operatorAllowed
                      ? "Der Admin hat dir den Zugang freigegeben."
                      : "Der Admin muss dir den Zugang freigeben."}
                  </p>
                ),
              }}
            />
          }
        />
      }
      sourcesEdit={sourcesPanel("edit")}
      sourcesView={sourcesPanel("view")}
    />
  );
}
