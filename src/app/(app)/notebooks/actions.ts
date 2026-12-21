"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  copySharedDemo,
  createNotebook,
  createSharedDemo,
  deleteNotebook,
  renameNotebook,
  renameWithDemo,
  type NotebookFormState,
} from "@/features/notebooks";
import { listNotebookFiles, removeFiles } from "@/features/sources";
import { ROUTES } from "@/shared/config/routes";
import {
  getDemoCopyContext,
  getDemoUpdater,
  getNotebookRepository,
  getSharedDemoGateway,
  ownerOfNotebook,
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

const DEMO_CHANGE_MESSAGES = {
  forbidden: "Nur Admins bestimmen das Demo-Notebook.",
  copy: "Eine Kopie kann nicht das Demo-Notebook werden.",
  "demo-exists":
    "Es gibt inzwischen ein anderes Demo-Notebook. Lade die Seite neu und versuche es erneut.",
} as const;

// An admin renames and decides about the demo in one step: name and status change together or not
// at all.
async function renameWithDemoSwitch(
  notebookId: string,
  formData: FormData,
): Promise<NotebookFormState> {
  const result = await renameWithDemo(
    notebookId,
    {
      name: formData.get("name"),
      shared: formData.get("demo") === "on",
      replace: formData.get("replace") === "true",
    },
    { demo: await getDemoUpdater() },
  );

  switch (result.status) {
    case "updated":
      revalidatePath(ROUTES.notebooks);
      revalidatePath(ROUTES.notebook(notebookId));
      return { done: true };
    case "invalid-input":
      return { fieldErrors: result.fieldErrors };
    case "not-found":
      return { formError: NOT_FOUND_MESSAGE };
    case "unavailable":
      return { formError: RENAME_UNAVAILABLE_MESSAGE };
    default:
      return { formError: DEMO_CHANGE_MESSAGES[result.status] };
  }
}

// The notebook id is bound on the server (see the page), so the form cannot name another one.
export async function renameNotebookAction(
  notebookId: string,
  _previous: NotebookFormState,
  formData: FormData,
): Promise<NotebookFormState> {
  const user = await protectPrivateArea();
  if (user.role === "admin" && formData.has("demo")) {
    return renameWithDemoSwitch(notebookId, formData);
  }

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
  // The files of the shared demo lie under the path of its owner, whoever deletes it. They are
  // listed first: once the notebook is gone, nothing says where they were.
  const ownerId = await ownerOfNotebook(user, notebookId);
  const files = await listNotebookFiles(notebookId, { ownerId, files: lister });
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
