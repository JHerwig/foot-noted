import "server-only";
import { createSupabaseNotebookRepository } from "@/features/notebooks";
import { sessionConfig } from "./session";

export async function getNotebookRepository() {
  return createSupabaseNotebookRepository(await sessionConfig());
}
