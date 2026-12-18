"use client";

import { Check, Settings } from "lucide-react";
import { useState, useTransition } from "react";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/dialog";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { FormMessage } from "@/shared/ui/form-parts";
import type { AgentId, AgentOption } from "../application/agents";

type AgentPickerProps = {
  agents: AgentOption[];
  // Null when the user may use no agent at all.
  active: AgentId | null;
  select: (agent: AgentId) => Promise<{ ok: boolean }>;
  // What the gear of each agent opens, built on the server (e.g. the form for the key).
  settings: Record<AgentId, React.ReactNode>;
};

const PLACEHOLDERS = ["OpenAI", "OpenRouter", "Local LLM"] as const;
const IN_DEVELOPMENT = "In Entwicklung …";
const SELECT_FAILED =
  "Der Agent konnte gerade nicht gewechselt werden. Bitte versuche es noch einmal.";
const NOT_AVAILABLE: Record<AgentId, string> = {
  claude: "Hinterlege zuerst einen API-Key (Zahnrad).",
  "free-tier": "Der Admin muss dir den Zugang freigeben.",
};

// Modelled on the model picker of the chat in VS Code: a button with the active agent, a list
// with a check mark, and a gear per agent for its settings.
export function AgentPicker({ agents, active, select, settings }: Readonly<AgentPickerProps>) {
  const [open, setOpen] = useState(false);
  const [configuring, setConfiguring] = useState<AgentId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const activeLabel = agents.find((agent) => agent.id === active)?.label ?? "Kein Agent";

  function choose(agent: AgentId) {
    startTransition(async () => {
      const result = await select(agent).catch(() => ({ ok: false }));
      setError(result.ok ? null : SELECT_FAILED);
      if (result.ok) setOpen(false);
    });
  }

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          render={<Button type="button" variant="outline" className="min-h-11" />}
          aria-label={`Agent: ${activeLabel}`}
        >
          {activeLabel}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="top" align="start" sideOffset={8}>
            <Popover.Popup className="bg-card border-line z-50 flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-1 rounded-lg border p-2 shadow-md">
              <Popover.Title className="sr-only">Agent wählen</Popover.Title>
              <ul aria-label="Agenten" className="flex flex-col gap-1">
                {agents.map((agent) => (
                  <li key={agent.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-disabled={!agent.available}
                      aria-pressed={agent.id === active}
                      title={agent.available ? undefined : NOT_AVAILABLE[agent.id]}
                      disabled={pending}
                      onClick={() => {
                        if (agent.available) choose(agent.id);
                      }}
                      className="hover:bg-soft aria-disabled:text-muted-foreground flex min-h-11 flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                    >
                      <span className="size-4">
                        {agent.id === active ? <Check className="size-4" aria-hidden /> : null}
                      </span>
                      {agent.label}
                      {agent.available ? null : (
                        <span className="text-muted-foreground text-xs">nicht verfügbar</span>
                      )}
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="min-h-11 min-w-11"
                      aria-label={`${agent.label} einrichten`}
                      onClick={() => {
                        setOpen(false);
                        setConfiguring(agent.id);
                      }}
                    >
                      <Settings aria-hidden />
                    </Button>
                  </li>
                ))}
                {PLACEHOLDERS.map((name) => (
                  <li key={name} className="flex items-center gap-1">
                    <DisabledButton
                      reason={IN_DEVELOPMENT}
                      className="min-h-11 flex-1 justify-start"
                    >
                      {name}
                    </DisabledButton>
                    <DisabledButton reason={IN_DEVELOPMENT} className="min-h-11 min-w-11">
                      <Settings aria-label={`${name} einrichten`} role="img" />
                    </DisabledButton>
                  </li>
                ))}
              </ul>
              {error ? <FormMessage>{error}</FormMessage> : null}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      <Dialog open={configuring !== null} onOpenChange={(next) => !next && setConfiguring(null)}>
        <DialogContent>
          <DialogTitle>
            {configuring ? agents.find((agent) => agent.id === configuring)?.label : ""} einrichten
          </DialogTitle>
          {configuring ? settings[configuring] : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
