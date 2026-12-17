import type { Metadata } from "next";
import { NotebookWorkspace } from "@/features/notebooks";

export const metadata: Metadata = { title: "Notebook" };

// Placeholder: the name comes from the database once notebooks exist (M3).
const PLACEHOLDER_NAME = "Beispiel-Notebook";

export default function NotebookPage() {
  return <NotebookWorkspace name={PLACEHOLDER_NAME} />;
}
