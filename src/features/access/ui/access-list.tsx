"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { FormMessage } from "@/shared/ui/form-parts";
import { Tooltip } from "@/shared/ui/tooltip";
import type { AccessEntry } from "../application/describe-accesses";
import type { Access } from "../domain/preferences";
import { ACCESS_NAMES } from "./access-names";

export type ToggleResult = { error?: string };

type AccessListProps = {
  entries: AccessEntry[];
  toggle: (access: Access, active: boolean) => Promise<ToggleResult>;
  // Without it the list cannot be reordered.
  reorder?: (order: Access[]) => Promise<ToggleResult>;
};

const REASONS: Record<NonNullable<AccessEntry["reason"]>, string> = {
  "no-key": "Du hast noch keinen Claude-Key gespeichert.",
  "not-approved": "Der Admin hat diesen Anbieter für dich nicht freigegeben.",
  "no-operator-key": "Der Admin hat noch keinen Claude-Key hinterlegt.",
};

export function AccessList({ entries, toggle, reorder }: Readonly<AccessListProps>) {
  const [order, setOrder] = useState(() => entries.map((entry) => entry.access));
  const dragged = useRef<Access | null>(null);
  const [active, setActive] = useState(() => new Map(entries.map((e) => [e.access, e.active])));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const byAccess = new Map(entries.map((entry) => [entry.access, entry]));

  function change(access: Access, next: boolean) {
    setError(null);
    setActive((current) => new Map(current).set(access, next));
    startTransition(async () => {
      const result = await toggle(access, next);
      if (!result.error) return;
      setActive((current) => new Map(current).set(access, !next));
      setError(result.error);
    });
  }

  function move(access: Access, target: number) {
    const from = order.indexOf(access);
    if (!reorder || from === target || target < 0 || target >= order.length) return;
    const previous = order;
    const next = order.filter((item) => item !== access);
    next.splice(target, 0, access);

    setError(null);
    setOrder(next);
    startTransition(async () => {
      const result = await reorder(next);
      if (!result.error) return;
      setOrder(previous);
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Deine Fragen gehen von oben nach unten an den ersten aktiven Anbieter. Ist er am Limit oder
        ausgefallen, kommt der nächste dran.
      </p>
      <p className="text-muted-foreground text-sm">
        Der Haken schaltet einen Anbieter ein oder aus, ein ausgeschalteter Anbieter wird nicht
        benutzt. Die Reihenfolge änderst du per Ziehen oder mit den Pfeilen.
      </p>
      <ul className="flex flex-col">
        {order
          .flatMap((access, index) => {
            const entry = byAccess.get(access);
            return entry ? [{ access, entry, index }] : [];
          })
          .map(({ access, entry, index }) => (
            <AccessRow
              key={access}
              entry={entry}
              checked={active.get(access) === true}
              onChange={(next) => change(access, next)}
              move={
                reorder
                  ? {
                      first: index === 0,
                      last: index === order.length - 1,
                      by: (offset) => move(access, index + offset),
                      drag: {
                        start: () => {
                          dragged.current = access;
                        },
                        drop: () => {
                          if (dragged.current) move(dragged.current, index);
                          dragged.current = null;
                        },
                      },
                    }
                  : null
              }
            />
          ))}
      </ul>
      {error ? <FormMessage>{error}</FormMessage> : null}
    </div>
  );
}

type RowMove = {
  first: boolean;
  last: boolean;
  by: (offset: number) => void;
  drag: { start: () => void; drop: () => void };
};

type RowProps = {
  entry: AccessEntry;
  checked: boolean;
  onChange: (next: boolean) => void;
  move: RowMove | null;
};

// An access the user may not use stays focusable (`aria-disabled`), so that its reason can be
// reached by keyboard and by tap (docs/ui-guidelines.md).
function AccessRow({ entry, checked, onChange, move }: Readonly<RowProps>) {
  const id = useId();
  const reasonId = useId();
  const [open, setOpen] = useState(false);
  const reason = entry.reason ? REASONS[entry.reason] : null;

  const input = (
    <input
      id={id}
      type="checkbox"
      className="accent-primary size-5 shrink-0"
      checked={entry.usable && checked}
      aria-disabled={entry.usable ? undefined : true}
      aria-describedby={reason ? reasonId : undefined}
      onChange={(event) => {
        if (entry.usable) onChange(event.target.checked);
      }}
      onClick={() => {
        if (!entry.usable) setOpen(true);
      }}
    />
  );

  return (
    <li
      className="flex min-h-11 items-center gap-3"
      draggable={move !== null}
      onDragStart={move?.drag.start}
      onDragOver={(event) => move && event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        move?.drag.drop();
      }}
    >
      {move ? <GripVertical aria-hidden className="text-muted-foreground size-4 shrink-0" /> : null}
      {reason ? (
        <Tooltip content={reason} contentId={reasonId} open={open} onOpenChange={setOpen}>
          {input}
        </Tooltip>
      ) : (
        input
      )}
      <label htmlFor={id} className={entry.usable ? "" : "text-muted-foreground"}>
        {ACCESS_NAMES[entry.access]}
      </label>
      {move ? (
        <span className="ml-auto flex">
          <MoveButton
            label={`${ACCESS_NAMES[entry.access]} nach oben`}
            disabled={move.first}
            onClick={() => move.by(-1)}
          >
            <ArrowUp aria-hidden className="size-4" />
          </MoveButton>
          <MoveButton
            label={`${ACCESS_NAMES[entry.access]} nach unten`}
            disabled={move.last}
            onClick={() => move.by(1)}
          >
            <ArrowDown aria-hidden className="size-4" />
          </MoveButton>
        </span>
      ) : null}
    </li>
  );
}

type MoveButtonProps = {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
};

// `aria-disabled` instead of `disabled` keeps the button in the tab order (docs/ui-guidelines.md).
function MoveButton({ label, disabled, onClick, children }: Readonly<MoveButtonProps>) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled ? true : undefined}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className="hover:bg-muted flex size-11 items-center justify-center rounded-md aria-disabled:opacity-40"
    >
      {children}
    </button>
  );
}
