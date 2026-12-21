"use client";

import { useId, useState, useTransition } from "react";
import { FormMessage } from "@/shared/ui/form-parts";

export type AccessChoice = {
  // "Auto" first, then the active accesses the user may use.
  options: { value: string; label: string }[];
  selected: string;
  // Saves the choice on the server. The error is shown and the choice goes back.
  choose: (value: string) => Promise<{ error?: string }>;
};

// The access to ask with, below the field of the question. Auto follows the order of the list on
// the profile page, a pick means only that access.
export function AccessSelect({ options, selected, choose }: Readonly<AccessChoice>) {
  const id = useId();
  const [value, setValue] = useState(selected);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function change(next: string) {
    const previous = value;
    setError(null);
    setValue(next);
    startTransition(async () => {
      const result = await choose(next);
      if (!result.error) return;
      setValue(previous);
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={id} className="text-muted-foreground">
          Zugang
        </label>
        <select
          id={id}
          value={value}
          onChange={(event) => change(event.target.value)}
          className="border-input bg-card min-h-11 rounded-lg border px-2"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      {error ? <FormMessage>{error}</FormMessage> : null}
    </div>
  );
}
