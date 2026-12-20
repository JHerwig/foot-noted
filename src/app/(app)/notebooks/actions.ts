"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  copySharedDemo,
  createNotebook,
  createSharedDemo,
  deleteNotebook,
  renameNotebook,
  type NotebookFormState,
} from "@/features/notebooks";
import { listNotebookFiles, removeFiles } from "@/features/sources";
import { ROUTES } from "@/shared/config/routes";
import {
  getDemoCopyContext,
  getNotebookRepository,
  getSharedDemoGateway,
} from "../../_lib/notebooks";
import { protectPrivateArea } from "../../_lib/session";
import { getNotebookFileServices } from "../../_lib/sources";

const UNAVAILABLE_MESSAGE =
  "Das Notebook konnte nicht angelegt werden. Bitte versuche es in einem Moment erneut.";

export async function createNotebookAction(
  _previous: NotebookFormState,
  formData: FormData,
): Promise<NotebookFormState> {
  await protectPrivateArea();
  const result = await createNotebook(
    { name: formData.get("name") },
    { notebooks: await getNotebookRepository() },
  );

  switch (result.status) {
    case "created":
      revalidatePath(ROUTES.notebooks);
      return { done: true };
    case "invalid-input":
      return { fieldErrors: result.fieldErrors };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}

const DEMO_UNAVAILABLE_MESSAGE =
  "Das Demo-Notebook konnte nicht angelegt werden. Bitte versuche es in einem Moment erneut.";
const DEMO_EXISTS_MESSAGE = "Es gibt bereits ein Demo-Notebook.";
const DEMO_FORBIDDEN_MESSAGE = "Nur Admins legen das Demo-Notebook an.";

export async function createSharedDemoAction(): Promise<NotebookFormState> {
  await protectPrivateArea();
  const result = await createSharedDemo({ demo: await getSharedDemoGateway() });

  switch (result.status) {
    case "created":
      revalidatePath(ROUTES.notebooks);
      redirect(ROUTES.notebook(result.notebookId));
    // The list is stale: another admin was faster, so the card is gone after a refresh.
    case "exists":
      revalidatePath(ROUTES.notebooks);
      return { formError: DEMO_EXISTS_MESSAGE };
    case "forbidden":
      return { formError: DEMO_FORBIDDEN_MESSAGE };
    case "unavailable":
      return { formError: DEMO_UNAVAILABLE_MESSAGE };
  }
}

const COPY_MESSAGES = {
  "no-demo": "Es gibt kein Demo-Notebook zum Kopieren.",
  "has-copy": "Du hast das Demo-Notebook schon kopiert.",
  forbidden: "Admins teilen das Demo-Notebook, sie kopieren es nicht.",
  "quota-exceeded":
    "Dein Speicher reicht für das Demo-Notebook nicht. Lösche Quellen oder Notebooks und versuche es erneut.",
  unavailable:
    "Das Demo-Notebook konnte nicht kopiert werden. Bitte versuche es in einem Moment erneut.",
} as const;

export async function copySharedDemoAction(): Promise<NotebookFormState> {
  const user = await protectPrivateArea();
  const result = await copySharedDemo(user.id, getDemoCopyContext());

  if (result.status === "copied") {
    revalidatePath(ROUTES.notebooks);
    redirect(ROUTES.notebook(result.notebookId));
  }
  // Another request may have changed what the list shows, so it is loaded again.
  if (result.status !== "unavailable" && result.status !== "quota-exceeded") {
    revalidatePath(ROUTES.notebooks);
  }
  return { formError: COPY_MESSAGES[result.status] };
}

const RENAME_UNAVAILABLE_MESSAGE =
  "Das Notebook konnte nicht umbenannt werden. Bitte versuche es in einem Moment erneut.";
const NOT_FOUND_MESSAGE = "Dieses Notebook gibt es nicht mehr.";

// The notebook id is bound on the server (see the page), so the form cannot name another one.
export async function renameNotebookAction(
  notebookId: string,
  _previous: NotebookFormState,
  formData: FormData,
): Promise<NotebookFormState> {
  await protectPrivateArea();
  const result = await renameNotebook(
    notebookId,
    { name: formData.get("name") },
    { notebooks: await getNotebookRepository() },
  );

  switch (result.status) {
    case "renamed":
      revalidatePath(ROUTES.notebooks);
      return { done: true };
    case "invalid-input":
      return { fieldErrors: result.fieldErrors };
    case "not-found":
      return { formError: NOT_FOUND_MESSAGE };
    case "unavailable":
      return { formError: RENAME_UNAVAILABLE_MESSAGE };
  }
}

const DELETE_UNAVAILABLE_MESSAGE =
  "Das Notebook konnte nicht gelöscht werden. Bitte versuche es in einem Moment erneut.";

export async function deleteNotebookAction(notebookId: string): Promise<NotebookFormState> {
  const user = await protectPrivateArea();
  const { lister, remover } = getNotebookFileServices();
  // The files are listed first: once the notebook is gone, nothing says where they were.
  const files = await listNotebookFiles(notebookId, { ownerId: user.id, files: lister });
  if (files.status === "unavailable") return { formError: DELETE_UNAVAILABLE_MESSAGE };

  const result = await deleteNotebook(notebookId, { notebooks: await getNotebookRepository() });

  switch (result.status) {
    // A notebook that is already gone is what the user wanted.
    case "deleted":
      // The notebook is gone for the user either way. Files that could not be removed are not
      // reachable through the app any more, and stay in the private bucket.
      await removeFiles(files.paths, remover);
      revalidatePath(ROUTES.notebooks);
      return { done: true };
    case "not-found":
      revalidatePath(ROUTES.notebooks);
      return { done: true };
    case "unavailable":
      return { formError: DELETE_UNAVAILABLE_MESSAGE };
  }
}
