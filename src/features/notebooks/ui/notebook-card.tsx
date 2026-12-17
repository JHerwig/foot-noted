import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import type { Notebook } from "../application/notebooks";
import type { NotebookFormState } from "./notebook-form-state";
import { DeleteNotebookDialog } from "./delete-notebook-dialog";
import { RenameNotebookDialog } from "./rename-notebook-dialog";

type NotebookCardProps = {
  notebook: Notebook;
  renameAction: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
  deleteAction: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

export function NotebookCard({
  notebook,
  renameAction,
  deleteAction,
}: Readonly<NotebookCardProps>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="break-words">{notebook.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          {notebook.sourceCount} Quellen · {notebook.questionCount} Fragen
        </p>
        <div className="flex gap-2">
          <RenameNotebookDialog name={notebook.name} action={renameAction} />
          <DeleteNotebookDialog name={notebook.name} action={deleteAction} />
          <Button
            variant="outline"
            size="icon"
            aria-label={`${notebook.name} öffnen`}
            render={<Link href={ROUTES.notebook(notebook.id)} />}
          >
            <ArrowRight aria-hidden />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
