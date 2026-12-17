export const AGENT_IDS = ["claude", "free-tier"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

export type AgentOption = { id: AgentId; label: string; available: boolean };

export const AGENT_LABELS: Record<AgentId, string> = {
  claude: "Claude",
  "free-tier": "Free Tier",
};

// Claude needs a key of the user, the free tier the approval of the admin (or the admin role).
export function agentOptions(access: {
  hasPersonalKey: boolean;
  operatorAllowed: boolean;
}): AgentOption[] {
  return AGENT_IDS.map((id) => ({
    id,
    label: AGENT_LABELS[id],
    available: id === "claude" ? access.hasPersonalKey : access.operatorAllowed,
  }));
}

// The agent the user chose if they may still use it, otherwise the first one they may use.
export function activeAgent(options: AgentOption[], preferred: AgentId | null): AgentId | null {
  const usable = options.filter((option) => option.available);
  return usable.find((option) => option.id === preferred)?.id ?? usable[0]?.id ?? null;
}

export function isAgentId(value: unknown): value is AgentId {
  return AGENT_IDS.some((id) => id === value);
}
