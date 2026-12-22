"use client";

import { useId, useState, useTransition } from "react";
import { FormMessage } from "@/shared/ui/form-parts";

export type AccessChoice = {
  // "Automatisch" first, then the active accesses the user may use.
  // `pill` is what the pill shows instead of `label`, if it says more.
  options: { value: string; label: string; pill?: string }[];
  selected: string;
  // Saves the choice on the server. The error is shown and the choice goes back.
  choose: (value: string) => Promise<{ error?: string }>;
};

// The provider to ask with, a pill below the field of the question. Automatisch follows the order
// of the list on the profile page, a pick means only that provider.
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

  const current = options.find((option) => option.value === value);
  const text = current?.pill ?? current?.label ?? "";

  return (
    <div className="flex flex-col gap-2">
      {/* The native select sits invisibly over the pill: the pill may say more than the options. */}
      <div className="bg-muted focus-within:ring-ring relative flex min-h-11 w-fit max-w-full items-center rounded-full px-4 text-sm focus-within:ring-2">
        <span aria-hidden className="truncate">
          {text}
        </span>
        <select
          id={id}
          aria-label="KI-Anbieter"
          value={value}
          onChange={(event) => change(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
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
