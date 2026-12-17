"use server";

import { revalidatePath } from "next/cache";
import { createNotebook, renameNotebook, type NotebookFormState } from "@/features/notebooks";
import { ROUTES } from "@/shared/config/routes";
import { getNotebookRepository } from "../../_lib/notebooks";
import { protectPrivateArea } from "../../_lib/session";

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
