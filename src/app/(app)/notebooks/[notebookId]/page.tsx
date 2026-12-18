import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getNotebook, NotebookWorkspace } from "@/features/notebooks";
import { ChatPanel } from "@/features/chat";
import { listSources, SourcesPanel } from "@/features/sources";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getNotebookRepository } from "../../../_lib/notebooks";
import { protectPrivateArea } from "../../../_lib/session";
import { getSourceReader } from "../../../_lib/sources";
import { askAction, completeUploadAction, deleteSourceAction, startUploadAction } from "./actions";

export const metadata: Metadata = { title: "Notebook" };

export default async function NotebookPage({
  params,
}: Readonly<{ params: Promise<{ notebookId: string }> }>) {
  await protectPrivateArea();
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

  return (
    <NotebookWorkspace
      name={result.notebook.name}
      sourceCount={sources.sources.length}
      chat={
        <ChatPanel
          sources={sources.sources.map(({ id, name }) => ({ id, name }))}
          ask={askAction.bind(null, notebookId)}
        />
      }
      sources={
        <SourcesPanel
          notebookId={notebookId}
          sources={sources.sources}
          start={startUploadAction}
          complete={completeUploadAction}
          remove={deleteSourceAction}
        />
      }
    />
  );
}
