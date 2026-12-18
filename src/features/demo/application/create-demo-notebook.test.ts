import { describe, expect, it } from "vitest";
import { quoteAppearsOnPage } from "@/features/chat/domain/citation";
import { DEMO_DOCUMENTS, DEMO_NOTEBOOK_NAME } from "../domain/demo-content";
import { createDemoNotebook, type DemoDeps } from "./create-demo-notebook";

type Recorded = {
  created: string[];
  imported: { notebookId: string; fileName: string; bytes: Uint8Array }[];
  appended: { notebookId: string; question: string; result: { status: string } }[];
  discarded: string[];
};

function setUp(overrides: Partial<DemoDeps> = {}) {
  const recorded: Recorded = { created: [], imported: [], appended: [], discarded: [] };
  const deps: DemoDeps = {
    notebooks: {
      async create(name) {
        recorded.created.push(name);
        return { id: "notebook-1" };
      },
      async discard(id) {
        recorded.discarded.push(id);
      },
    },
    sources: {
      async importPdf(notebookId, fileName, bytes) {
        recorded.imported.push({ notebookId, fileName, bytes });
        return `source-${fileName}`;
      },
    },
    history: {
      async append(notebookId, question, result) {
        recorded.appended.push({ notebookId, question, result });
      },
    },
    ...overrides,
  };
  return { deps, recorded };
}

describe("createDemoNotebook", () => {
  it("creates the notebook with the three documents and the history", async () => {
    const { deps, recorded } = setUp();

    expect(await createDemoNotebook(deps)).toEqual({ status: "created", notebookId: "notebook-1" });

    expect(recorded.created).toEqual([DEMO_NOTEBOOK_NAME]);
    expect(recorded.imported.map((file) => file.fileName)).toEqual(
      DEMO_DOCUMENTS.map((demo) => demo.fileName),
    );
    expect(recorded.imported.every((file) => file.notebookId === "notebook-1")).toBe(true);
    expect(recorded.imported.every((file) => file.bytes.length > 100)).toBe(true);
    expect(recorded.appended).toHaveLength(2);
    expect(recorded.discarded).toEqual([]);
  });

  it("stores a question whose sources contradict each other, with every answer cited", async () => {
    const { deps, recorded } = setUp();
    await createDemoNotebook(deps);

    const first = recorded.appended[0]?.result as unknown as {
      answers: { citations: { sourceId: string }[] }[];
    };

    expect(first.answers).toHaveLength(2);
    const sourceIds = first.answers.flatMap((answer) => answer.citations.map((c) => c.sourceId));
    expect(new Set(sourceIds)).toEqual(
      new Set(DEMO_DOCUMENTS.map((demo) => `source-${demo.fileName}`)),
    );
  });

  it("stores a follow-up that shows how the question was understood", async () => {
    const { deps, recorded } = setUp();
    await createDemoNotebook(deps);

    const followUp = recorded.appended[1]?.result as unknown as {
      understood: string;
      rewritten: boolean;
    };

    expect(followUp.rewritten).toBe(true);
    expect(followUp.understood).toMatch(/Vermieter/);
  });

  it("only quotes what is written on the cited page", async () => {
    const { deps, recorded } = setUp();
    await createDemoNotebook(deps);

    const citations = recorded.appended
      .flatMap(
        (entry) =>
          (
            entry.result as unknown as {
              answers: { citations: { sourceId: string; pageNumber: number; quote: string }[] }[];
            }
          ).answers,
      )
      .flatMap((answer) => answer.citations);

    expect(citations.length).toBeGreaterThanOrEqual(3);
    for (const citation of citations) {
      const demo = DEMO_DOCUMENTS.find((entry) => `source-${entry.fileName}` === citation.sourceId);
      const page = demo?.document.pages[citation.pageNumber - 1];
      expect(page, citation.quote).toBeDefined();
      expect(quoteAppearsOnPage(citation.quote, page?.paragraphs.join("\n") ?? "")).toBe(true);
    }
  });

  it("removes what it started when a document cannot be imported", async () => {
    const { deps, recorded } = setUp({
      sources: { importPdf: async () => null },
    });

    expect(await createDemoNotebook(deps)).toEqual({ status: "unavailable" });
    expect(recorded.discarded).toEqual(["notebook-1"]);
    expect(recorded.appended).toEqual([]);
  });

  it("removes what it started when saving the history fails", async () => {
    const { deps, recorded } = setUp({
      history: {
        async append() {
          throw new Error("down");
        },
      },
    });

    expect(await createDemoNotebook(deps)).toEqual({ status: "unavailable" });
    expect(recorded.discarded).toEqual(["notebook-1"]);
  });

  it("creates nothing when the notebook cannot be created", async () => {
    const { deps, recorded } = setUp({
      notebooks: {
        async create() {
          throw new Error("down");
        },
        async discard(id) {
          recorded.discarded.push(id);
        },
      },
    });

    expect(await createDemoNotebook(deps)).toEqual({ status: "unavailable" });
    expect(recorded.imported).toEqual([]);
    expect(recorded.discarded).toEqual([]);
  });

  it("still reports the failure when the clean-up fails too", async () => {
    const { deps } = setUp({
      sources: { importPdf: async () => null },
      notebooks: {
        async create() {
          return { id: "notebook-1" };
        },
        async discard() {
          throw new Error("down");
        },
      },
    });

    expect(await createDemoNotebook(deps)).toEqual({ status: "unavailable" });
  });
});
