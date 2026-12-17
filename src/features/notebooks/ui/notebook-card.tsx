import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import type { Notebook } from "../application/notebooks";

export function NotebookCard({ notebook }: Readonly<{ notebook: Notebook }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="break-words">{notebook.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          {notebook.sourceCount} Quellen · {notebook.questionCount} Fragen
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label={`${notebook.name} öffnen`}
          render={<Link href={ROUTES.notebook(notebook.id)} />}
        >
          <ArrowRight aria-hidden />
        </Button>
      </CardContent>
    </Card>
  );
}
