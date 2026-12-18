"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createDemoNotebook, type DemoFormState } from "@/features/demo";
import {
  createNotebook,
  deleteNotebook,
  renameNotebook,
  type NotebookFormState,
} from "@/features/notebooks";
import { listNotebookFiles, removeFiles } from "@/features/sources";
import { ROUTES } from "@/shared/config/routes";
import { getDemoDeps } from "../../_lib/demo";
import { getNotebookRepository } from "../../_lib/notebooks";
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

const DEMO_UNAVAILABLE_MESSAGE =
  "Das Demo-Notebook konnte nicht angelegt werden. Bitte versuche es noch einmal.";

export async function createDemoNotebookAction(): Promise<DemoFormState> {
  const user = await protectPrivateArea();
  const result = await createDemoNotebook(await getDemoDeps(user.id));

  if (result.status === "unavailable") return { formError: DEMO_UNAVAILABLE_MESSAGE };
  revalidatePath(ROUTES.notebooks);
  redirect(ROUTES.notebook(result.notebookId));
}
