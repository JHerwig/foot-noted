"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { FormMessage } from "@/shared/ui/form-parts";
import {
  SHARED_ACCESSES,
  type AccessScope,
  type AccessSettings,
  type SharedAccess,
} from "../domain/access";
import type { ToggleResult } from "./access-list";

type AccessScopeSettingsProps = {
  settings: AccessSettings;
  change: (access: SharedAccess, scope: AccessScope) => Promise<ToggleResult>;
  usersHref: string;
};

const NAMES: Record<SharedAccess, string> = {
  operator: "Betreiber-Key",
  cloudflare: "Cloudflare",
  groq: "Groq",
};

// Only rendered for admins. The server checks the role again when a setting changes.
export function AccessScopeSettings({
  settings,
  change,
  usersHref,
}: Readonly<AccessScopeSettingsProps>) {
  const [scopes, setScopes] = useState(settings);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(access: SharedAccess, approvedOnly: boolean) {
    const previous = scopes[access];
    const next: AccessScope = approvedOnly ? "approved" : "all";
    setError(null);
    setScopes((current) => ({ ...current, [access]: next }));
    startTransition(async () => {
      const result = await change(access, next);
      if (!result.error) return;
      setScopes((current) => ({ ...current, [access]: previous }));
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <p className="text-muted-foreground text-sm">
        Freigabe: Ist ein Zugang „nur per User-Freigabe“, nutzen ihn nur Nutzer, die du auf der
        Seite{" "}
        <Link href={usersHref} className="underline">
          Nutzerverwaltung
        </Link>{" "}
        freigegeben hast, und du. Sonst darf ihn jeder nutzen. Die Änderung gilt sofort.
      </p>
      <ul className="flex flex-col">
        {SHARED_ACCESSES.map((access) => (
          <li key={access} className="flex min-h-11 items-center gap-3">
            <input
              id={`scope-${access}`}
              type="checkbox"
              className="accent-primary size-5 shrink-0"
              checked={scopes[access] === "approved"}
              onChange={(event) => toggle(access, event.target.checked)}
            />
            <label htmlFor={`scope-${access}`}>{NAMES[access]} nur per User-Freigabe</label>
          </li>
        ))}
      </ul>
      {error ? <FormMessage>{error}</FormMessage> : null}
    </div>
  );
}
