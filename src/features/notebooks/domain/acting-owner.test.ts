import { describe, expect, it } from "vitest";
import { actingOwnerId } from "./acting-owner";

const ADMIN = { id: "admin-b", role: "admin" as const };
const USER = { id: "user-1", role: "user" as const };

describe("actingOwnerId", () => {
  it("lets an admin act for the owner of the shared demo", () => {
    expect(actingOwnerId(ADMIN, { ownerId: "admin-a", demoKind: "shared" })).toBe("admin-a");
  });

  it.each([
    ["a private notebook of another admin", { ownerId: "admin-a" }],
    ["the copy of a user", { ownerId: "user-1", demoKind: "copy" as const }],
    ["a notebook of the admin", { ownerId: "admin-b" }],
  ])("lets an admin act as himself for %s", (_name, notebook) => {
    expect(actingOwnerId(ADMIN, notebook)).toBe("admin-b");
  });

  it("never lets an ordinary user act for somebody else, the shared demo included", () => {
    expect(actingOwnerId(USER, { ownerId: "admin-a", demoKind: "shared" })).toBe("user-1");
  });

  it("acts as the user himself when there is no such notebook", () => {
    expect(actingOwnerId(ADMIN, null)).toBe("admin-b");
  });
});
