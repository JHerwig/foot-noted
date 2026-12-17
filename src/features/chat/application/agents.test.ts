import { describe, expect, it } from "vitest";
import { activeAgent, agentOptions, isAgentId } from "./agents";

describe("agentOptions", () => {
  it("offers Claude with a key and the free tier with the approval", () => {
    expect(agentOptions({ hasPersonalKey: true, operatorAllowed: false })).toEqual([
      { id: "claude", label: "Claude", available: true },
      { id: "free-tier", label: "Free Tier", available: false },
    ]);
    expect(agentOptions({ hasPersonalKey: false, operatorAllowed: true })).toEqual([
      { id: "claude", label: "Claude", available: false },
      { id: "free-tier", label: "Free Tier", available: true },
    ]);
  });
});

describe("activeAgent", () => {
  const both = agentOptions({ hasPersonalKey: true, operatorAllowed: true });

  it("is the chosen agent while the user may use it", () => {
    expect(activeAgent(both, "free-tier")).toBe("free-tier");
    expect(activeAgent(both, "claude")).toBe("claude");
  });

  it("is the first usable agent when nothing is chosen", () => {
    expect(activeAgent(both, null)).toBe("claude");
  });

  it("moves on when the chosen agent is no longer usable", () => {
    const onlyFree = agentOptions({ hasPersonalKey: false, operatorAllowed: true });

    expect(activeAgent(onlyFree, "claude")).toBe("free-tier");
  });

  it("is none for a user who may use no agent", () => {
    expect(
      activeAgent(agentOptions({ hasPersonalKey: false, operatorAllowed: false }), null),
    ).toBeNull();
  });
});

describe("isAgentId", () => {
  it("knows the agents and nothing else", () => {
    expect(isAgentId("claude")).toBe(true);
    expect(isAgentId("free-tier")).toBe(true);
    expect(isAgentId("openai")).toBe(false);
    expect(isAgentId(42)).toBe(false);
  });
});
