import type { Metadata } from "next";
import { DemoNotebookButton } from "@/features/demo";
import {
  CreateNotebookDialog,
  listNotebooks,
  NotebookCard,
  NotebookEmptyState,
} from "@/features/notebooks";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getNotebookRepository } from "../../_lib/notebooks";
import { protectPrivateArea } from "../../_lib/session";
import {
  createDemoNotebookAction,
  createNotebookAction,
  deleteNotebookAction,
  renameNotebookAction,
} from "./actions";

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

  return (
    <Page title="Notebooks" actions={<CreateNotebookDialog action={createNotebookAction} />}>
      {result.notebooks.length === 0 ? (
        <NotebookEmptyState demo={<DemoNotebookButton action={createDemoNotebookAction} />} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),22.5rem))] gap-4">
          {result.notebooks.map((notebook) => (
            <NotebookCard
              key={notebook.id}
              notebook={notebook}
              renameAction={renameNotebookAction.bind(null, notebook.id)}
              deleteAction={deleteNotebookAction.bind(null, notebook.id)}
            />
          ))}
        </div>
      )}
    </Page>
  );
}
