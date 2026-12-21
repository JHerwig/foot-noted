import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/ui/button";

type ListPaginationProps = {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
};

export function ListPagination({ page, pageCount, onPage }: Readonly<ListPaginationProps>) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Seiten" className="flex items-center justify-between gap-3">
      <Button type="button" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft aria-hidden />
        Zurück
      </Button>
      <span className="text-sm" aria-live="polite">
        Seite {page} von {pageCount}
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={page >= pageCount}
        onClick={() => onPage(page + 1)}
      >
        Weiter
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
