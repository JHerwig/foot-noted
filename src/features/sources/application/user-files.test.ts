import { describe, expect, it } from "vitest";
import { listUserFiles } from "./user-files";

const OWNER = "11111111-1111-4111-8111-111111111111";

describe("listUserFiles", () => {
  it("returns the paths of all notebooks of the user", async () => {
    const files = { listPathsOfOwner: () => Promise.resolve(["a.pdf", "b.pdf"]) };

    expect(await listUserFiles(OWNER, { files })).toEqual({
      status: "ok",
      paths: ["a.pdf", "b.pdf"],
    });
  });

  it("asks only for the files of this user", async () => {
    const asked: string[] = [];
    const files = {
      listPathsOfOwner(ownerId: string) {
        asked.push(ownerId);
        return Promise.resolve([]);
      },
    };

    await listUserFiles(OWNER, { files });

    expect(asked).toEqual([OWNER]);
  });

  it("returns nothing for an id that is no uuid, without asking", async () => {
    const files = {
      listPathsOfOwner: () => Promise.reject(new Error("must not be called")),
    };

    expect(await listUserFiles("not-a-uuid", { files })).toEqual({ status: "ok", paths: [] });
  });

  it("says unavailable when the database fails", async () => {
    const files = { listPathsOfOwner: () => Promise.reject(new Error("down")) };

    expect(await listUserFiles(OWNER, { files })).toEqual({ status: "unavailable" });
  });
});
