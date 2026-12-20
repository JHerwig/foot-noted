import type { Metadata } from "next";
import {
  CreateNotebookDialog,
  DemoCard,
  demoCardState,
  listNotebooks,
  NotebookCard,
  NotebookEmptyState,
  sharedDemoExists,
} from "@/features/notebooks";
import { getNotebookStorage } from "@/features/sources";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { getNotebookRepository, getSharedDemoGateway } from "../../_lib/notebooks";
import { protectPrivateArea } from "../../_lib/session";
import { getSourceSizeReader } from "../../_lib/sources";
import {
  createNotebookAction,
  createSharedDemoAction,
  deleteNotebookAction,
  renameNotebookAction,
} from "./actions";

export const metadata: Metadata = { title: "Notebooks" };

export default async function NotebooksPage() {
  const user = await protectPrivateArea();
  const result = await listNotebooks({ notebooks: await getNotebookRepository() });

  if (result.status === "unavailable") {
    return (
      <Page title="Notebooks">
        <LoadError>Die Notebooks konnten nicht geladen werden.</LoadError>
      </Page>
    );
  }

  const storage = await getNotebookStorage({ sizes: await getSourceSizeReader() });
  // Without an answer there is no card: offering a demo that may exist already could create a
  // second one.
  const demo = await sharedDemoExists({ demo: await getSharedDemoGateway() });
  const showsCreateCard =
    demo.status === "ok" &&
    demoCardState({
      isAdmin: user.role === "admin",
      sharedDemoExists: demo.exists,
      ownsCopy: result.notebooks.some((notebook) => notebook.demoKind === "copy"),
    }) === "create";
  const createCard = showsCreateCard ? (
    <DemoCard
      label="Demo Notebook für alle anlegen"
      pendingLabel="Wird angelegt …"
      action={createSharedDemoAction}
    />
  ) : undefined;

  return (
    <Page title="Notebooks" actions={<CreateNotebookDialog action={createNotebookAction} />}>
      {result.notebooks.length === 0 ? (
        <NotebookEmptyState demoCard={createCard} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),22.5rem))] gap-4">
          {createCard}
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
