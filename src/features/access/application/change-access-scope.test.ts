import { describe, expect, it, vi } from "vitest";
import type { AccessSettingsStore } from "../infrastructure/supabase-access-settings";
import { changeAccessScope } from "./change-access-scope";

const admin = { id: "a1", role: "admin" };
const user = { id: "u1", role: "user" };

function store(result: "changed" | "denied" = "changed") {
  return { setScope: vi.fn().mockResolvedValue(result) } satisfies Pick<
    AccessSettingsStore,
    "setScope"
  >;
}

describe("changeAccessScope", () => {
  it("lets an admin change the scope of a shared access", async () => {
    const settings = store();

    expect(await changeAccessScope(admin, "groq", "approved", settings)).toBe("changed");
    expect(settings.setScope).toHaveBeenCalledWith("groq", "approved");
  });

  it("refuses an ordinary user without asking the store", async () => {
    const settings = store();

    expect(await changeAccessScope(user, "groq", "approved", settings)).toBe("forbidden");
    expect(settings.setScope).not.toHaveBeenCalled();
  });

  it("reports a refusal of the database as forbidden", async () => {
    expect(await changeAccessScope(admin, "groq", "all", store("denied"))).toBe("forbidden");
  });

  it.each([
    ["own", "all"],
    ["openai", "all"],
    ["groq", "nobody"],
    ["groq", 1],
  ])("refuses the access %s with the scope %s", async (access, scope) => {
    const settings = store();

    expect(await changeAccessScope(admin, access, scope, settings)).toBe("invalid");
    expect(settings.setScope).not.toHaveBeenCalled();
  });

  it("reports a failure of the store", async () => {
    const settings = { setScope: vi.fn().mockRejectedValue(new Error("down")) };

    expect(await changeAccessScope(admin, "groq", "all", settings)).toBe("unavailable");
  });
});
