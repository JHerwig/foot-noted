import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { formatMegabytes } from "@/shared/lib/megabytes";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardTitle } from "@/shared/ui/card";
import type { Notebook } from "../application/notebooks";
import type { NotebookFormState } from "./notebook-form-state";
import { DeleteNotebookDialog } from "./delete-notebook-dialog";
import type { DemoSwitch } from "./notebook-name-dialog";
import { RenameNotebookDialog } from "./rename-notebook-dialog";

type NotebookCardProps = {
  notebook: Notebook;
  // Bytes the sources of the notebook occupy. Missing when they could not be read.
  storageBytes?: number;
  // Only given to admins, see demoSwitchFor.
  demoSwitch?: DemoSwitch;
  renameAction: (previous: NotebookFormState, formData: FormData) => Promise<NotebookFormState>;
  deleteAction: (previous: NotebookFormState) => Promise<NotebookFormState>;
};

export function NotebookCard({
  notebook,
  storageBytes,
  demoSwitch,
  renameAction,
  deleteAction,
}: Readonly<NotebookCardProps>) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="break-words">{notebook.name}</CardTitle>
              {notebook.demoKind && <Badge>Demo</Badge>}
            </div>
            {storageBytes !== undefined && (
              <p className="text-muted-foreground text-xs">{formatMegabytes(storageBytes)} MB</p>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            {notebook.sourceCount} Quellen · {notebook.questionCount} Fragen
          </p>
        </div>
        <div className="flex gap-2">
          <RenameNotebookDialog
            name={notebook.name}
            demoSwitch={demoSwitch}
            action={renameAction}
          />
          <DeleteNotebookDialog
            name={notebook.name}
            sharedDemo={notebook.demoKind === "shared"}
            action={deleteAction}
          />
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
