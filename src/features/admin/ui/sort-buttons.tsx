import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/shared/ui/button";
import type { SortDirection } from "./user-list-query";

type SortButtonsProps<K extends string> = {
  label: string;
  options: readonly { key: K; label: string }[];
  sort: K;
  dir: SortDirection;
  onSort: (key: K) => void;
};

// One button per sortable value. The active one shows the direction, also for screen readers.
export function SortButtons<K extends string>({
  label,
  options,
  sort,
  dir,
  onSort,
}: Readonly<SortButtonsProps<K>>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground text-sm" aria-hidden>
        Sortieren nach
      </span>
      {options.map((option) => {
        const active = option.key === sort;
        const direction = dir === "asc" ? "aufsteigend" : "absteigend";
        return (
          <Button
            key={option.key}
            type="button"
            variant={active ? "secondary" : "outline"}
            className="min-h-11"
            aria-pressed={active}
            aria-label={
              active
                ? `${option.label} sortieren, aktuell ${direction}`
                : `${option.label} sortieren`
            }
            onClick={() => onSort(option.key)}
          >
            {option.label}
            {active ? dir === "asc" ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden /> : null}
          </Button>
        );
      })}
    </div>
  );
}
