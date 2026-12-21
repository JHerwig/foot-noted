import { describe, expect, it, vi } from "vitest";
import {
  actingOwnerForNotebook,
  actingOwnerForSource,
  type NotebookOwnerLookup,
  type OwnedNotebook,
} from "./acting-owner";

const ADMIN = { id: "admin-b", role: "admin" as const };
const USER = { id: "user-1", role: "user" as const };
const SHARED = { ownerId: "admin-a", demoKind: "shared" as const };

function lookup(find = vi.fn<(id: string) => Promise<OwnedNotebook | null>>()) {
  if (find.getMockImplementation() === undefined) find.mockResolvedValue(SHARED);
  return { ofNotebook: find, ofSource: find } satisfies NotebookOwnerLookup;
}

describe("acting owner", () => {
  it("is the owner of the shared demo for an admin, by notebook and by source", async () => {
    expect(await actingOwnerForNotebook(ADMIN, "n1", { owners: lookup() })).toBe("admin-a");
    expect(await actingOwnerForSource(ADMIN, "s1", { owners: lookup() })).toBe("admin-a");
  });

  it("does not even look for an ordinary user", async () => {
    const owners = lookup();

    expect(await actingOwnerForNotebook(USER, "n1", { owners })).toBe("user-1");
    expect(owners.ofNotebook).not.toHaveBeenCalled();
  });

  it("is the admin himself when nothing is found", async () => {
    const owners = lookup(
      vi.fn<(id: string) => Promise<OwnedNotebook | null>>().mockResolvedValue(null),
    );

    expect(await actingOwnerForSource(ADMIN, "s1", { owners })).toBe("admin-b");
  });

  it("is the user himself when the lookup fails, so that the owner checks refuse", async () => {
    const owners = lookup(
      vi.fn<(id: string) => Promise<OwnedNotebook | null>>().mockRejectedValue(new Error("down")),
    );

    expect(await actingOwnerForNotebook(ADMIN, "n1", { owners })).toBe("admin-b");
  });
});
