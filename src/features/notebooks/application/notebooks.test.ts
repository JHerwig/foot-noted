import { describe, expect, it, vi } from "vitest";
import {
  createNotebook,
  getNotebook,
  listNotebooks,
  type Notebook,
  type NotebookRepository,
} from "./notebooks";

const NOTEBOOK: Notebook = {
  id: "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10",
  name: "Mein Notebook",
  sourceCount: 0,
  questionCount: 0,
};

function repository(overrides: Partial<NotebookRepository> = {}): NotebookRepository {
  return {
    list: vi.fn().mockResolvedValue([NOTEBOOK]),
    create: vi.fn().mockResolvedValue(NOTEBOOK),
    find: vi.fn().mockResolvedValue(NOTEBOOK),
    ...overrides,
  };
}

describe("listNotebooks", () => {
  it("returns the notebooks of the repository", async () => {
    expect(await listNotebooks({ notebooks: repository() })).toEqual({
      status: "ok",
      notebooks: [NOTEBOOK],
    });
  });

  it("returns an empty list as such", async () => {
    const notebooks = repository({ list: vi.fn().mockResolvedValue([]) });

    expect(await listNotebooks({ notebooks })).toEqual({ status: "ok", notebooks: [] });
  });

  it("is unavailable when the repository fails", async () => {
    const notebooks = repository({ list: vi.fn().mockRejectedValue(new Error("down")) });

    expect(await listNotebooks({ notebooks })).toEqual({ status: "unavailable" });
  });

  it("puts a demo notebook before the others", async () => {
    const demo: Notebook = { ...NOTEBOOK, id: "demo", name: "Demo", demoKind: "shared" };
    const notebooks = repository({ list: vi.fn().mockResolvedValue([NOTEBOOK, demo]) });

    expect(await listNotebooks({ notebooks })).toEqual({
      status: "ok",
      notebooks: [demo, NOTEBOOK],
    });
  });
});

describe("createNotebook", () => {
  it("creates a notebook with the trimmed name", async () => {
    const notebooks = repository();

    const result = await createNotebook({ name: "  Mein Notebook " }, { notebooks });

    expect(result).toEqual({ status: "created", notebook: NOTEBOOK });
    expect(notebooks.create).toHaveBeenCalledWith("Mein Notebook");
  });

  it("explains an empty name at the field and creates nothing", async () => {
    const notebooks = repository();

    const result = await createNotebook({ name: "   " }, { notebooks });

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { name: "Bitte gib einen Namen ein." },
    });
    expect(notebooks.create).not.toHaveBeenCalled();
  });

  it("explains a name that is too long", async () => {
    const result = await createNotebook({ name: "a".repeat(81) }, { notebooks: repository() });

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { name: "Der Name darf höchstens 80 Zeichen lang sein." },
    });
  });

  it("treats missing form data like an empty name", async () => {
    expect((await createNotebook(undefined, { notebooks: repository() })).status).toBe(
      "invalid-input",
    );
  });

  it("is unavailable when creating fails", async () => {
    const notebooks = repository({ create: vi.fn().mockRejectedValue(new Error("down")) });

    expect(await createNotebook({ name: "x" }, { notebooks })).toEqual({ status: "unavailable" });
  });
});

describe("getNotebook", () => {
  it("returns a notebook of the user", async () => {
    expect(await getNotebook(NOTEBOOK.id, { notebooks: repository() })).toEqual({
      status: "found",
      notebook: NOTEBOOK,
    });
  });

  it("does not find a notebook that is not visible to the user", async () => {
    const notebooks = repository({ find: vi.fn().mockResolvedValue(null) });

    expect(await getNotebook(NOTEBOOK.id, { notebooks })).toEqual({ status: "not-found" });
  });

  it("does not even ask the repository for something that cannot be an id", async () => {
    const notebooks = repository();

    expect(await getNotebook("beispiel", { notebooks })).toEqual({ status: "not-found" });
    expect(notebooks.find).not.toHaveBeenCalled();
  });

  it("is unavailable when the repository fails", async () => {
    const notebooks = repository({ find: vi.fn().mockRejectedValue(new Error("down")) });

    expect(await getNotebook(NOTEBOOK.id, { notebooks })).toEqual({ status: "unavailable" });
  });
});
