"use server";

import { revalidatePath } from "next/cache";
import { createNotebook, type NotebookFormState } from "@/features/notebooks";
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
