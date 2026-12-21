"use client";

import { useId, useState, useTransition } from "react";
import { FormMessage } from "@/shared/ui/form-parts";
import { Tooltip } from "@/shared/ui/tooltip";
import type { AccessEntry } from "../application/describe-accesses";
import type { Access } from "../domain/preferences";

export type ToggleResult = { error?: string };

type AccessListProps = {
  entries: AccessEntry[];
  toggle: (access: Access, active: boolean) => Promise<ToggleResult>;
};

const NAMES: Record<Access, string> = {
  own: "Eigener Claude-Key",
  operator: "Betreiber-Key",
  cloudflare: "Cloudflare",
  groq: "Groq",
};

const REASONS: Record<NonNullable<AccessEntry["reason"]>, string> = {
  "no-key": "Du hast noch keinen Claude-Key gespeichert.",
  "not-approved": "Der Admin hat diesen Zugang für dich nicht freigegeben.",
  "no-operator-key": "Der Admin hat noch keinen Claude-Key hinterlegt.",
};

export function AccessList({ entries, toggle }: Readonly<AccessListProps>) {
  const [active, setActive] = useState(() => new Map(entries.map((e) => [e.access, e.active])));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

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

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Fragen laufen über die aktiven Zugänge, von oben nach unten. Ist einer am Limit oder
        ausgefallen, kommt der nächste dran.
      </p>
      <ul className="flex flex-col">
        {entries.map((entry) => (
          <AccessRow
            key={entry.access}
            entry={entry}
            checked={active.get(entry.access) === true}
            onChange={(next) => change(entry.access, next)}
          />
        ))}
      </ul>
      {error ? <FormMessage>{error}</FormMessage> : null}
    </div>
  );
}

type RowProps = { entry: AccessEntry; checked: boolean; onChange: (next: boolean) => void };

// An access the user may not use stays focusable (`aria-disabled`), so that its reason can be
// reached by keyboard and by tap (docs/ui-guidelines.md).
function AccessRow({ entry, checked, onChange }: Readonly<RowProps>) {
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
    <li className="flex min-h-11 items-center gap-3">
      {reason ? (
        <Tooltip content={reason} contentId={reasonId} open={open} onOpenChange={setOpen}>
          {input}
        </Tooltip>
      ) : (
        input
      )}
      <label htmlFor={id} className={entry.usable ? "" : "text-muted-foreground"}>
        {NAMES[entry.access]}
      </label>
    </li>
  );
}
