import "server-only";
import {
  createSupabaseNotebookRepository,
  createSupabaseSharedDemoGateway,
} from "@/features/notebooks";
import { sessionConfig } from "./session";

export async function getNotebookRepository() {
  return createSupabaseNotebookRepository(await sessionConfig());
}

export async function getSharedDemoGateway() {
  return createSupabaseSharedDemoGateway(await sessionConfig());
}
