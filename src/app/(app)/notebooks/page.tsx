import type { Metadata } from "next";
import {
  CreateNotebookDialog,
  listNotebooks,
  NotebookCard,
  NotebookEmptyState,
} from "@/features/notebooks";
import { getNotebookStorage } from "@/features/sources";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getNotebookRepository } from "../../_lib/notebooks";
import { protectPrivateArea } from "../../_lib/session";
import { getSourceSizeReader } from "../../_lib/sources";
import { createNotebookAction, deleteNotebookAction, renameNotebookAction } from "./actions";

export const metadata: Metadata = { title: "Notebooks" };

export default async function NotebooksPage() {
  await protectPrivateArea();
  const result = await listNotebooks({ notebooks: await getNotebookRepository() });

  if (result.status === "unavailable") {
    return (
      <Page title="Notebooks">
        <LoadError>Die Notebooks konnten nicht geladen werden.</LoadError>
      </Page>
    );
  }

  const storage = await getNotebookStorage({ sizes: await getSourceSizeReader() });

  return (
    <Page title="Notebooks" actions={<CreateNotebookDialog action={createNotebookAction} />}>
      {result.notebooks.length === 0 ? (
        <NotebookEmptyState />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),22.5rem))] gap-4">
          {result.notebooks.map((notebook) => (
            <NotebookCard
              key={notebook.id}
              notebook={notebook}
              storageBytes={
                storage.status === "ok" ? (storage.bytesByNotebookId[notebook.id] ?? 0) : undefined
              }
              renameAction={renameNotebookAction.bind(null, notebook.id)}
              deleteAction={deleteNotebookAction.bind(null, notebook.id)}
            />
          ))}
        </div>
      )}
    </Page>
  );
}
