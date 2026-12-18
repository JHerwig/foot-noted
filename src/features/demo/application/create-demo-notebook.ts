import type { StoredResult } from "@/features/chat";
import {
  AMENDMENT,
  AMENDMENT_QUOTE,
  DEMO_NOTEBOOK_NAME,
  RENT_CONTRACT,
  RENT_CONTRACT_NOTICE_QUOTE,
  TENANT_NOTICE,
  TENANT_NOTICE_QUOTE,
  type DemoDocument,
} from "../domain/demo-content";
import { writeTextPdf } from "../domain/pdf-writer";

// Implemented in the app layer on top of the real upload, extraction and indexing, so that the
// demo sources are indistinguishable from uploaded ones. `importPdf` returns the id of the source
// once it is ready, or null if it could not be made ready.
export type DemoDeps = {
  notebooks: {
    create(name: string): Promise<{ id: string }>;
    // Removes the notebook with its sources and files.
    discard(notebookId: string): Promise<void>;
  };
  sources: {
    importPdf(notebookId: string, fileName: string, bytes: Uint8Array): Promise<string | null>;
  };
  history: {
    append(notebookId: string, question: string, result: StoredResult): Promise<unknown>;
  };
};

export type CreateDemoResult =
  { status: "created"; notebookId: string } | { status: "unavailable" };

const CONTRACT_NOTICE_PAGE = 2;
const TENANT_NOTICE_PAGE = 1;
const AMENDMENT_PAGE = 2;
const FIRST_QUESTION = "Wie lang ist die Kündigungsfrist?";
const FOLLOW_UP = "Gilt das auch für den Vermieter?";
const FOLLOW_UP_UNDERSTOOD = "Kündigungsfrist für den Vermieter";

type SourceIds = { contract: string; notice: string; amendment: string };

function found(sourceId: string, sourceName: string, pageNumber: number) {
  return {
    sourceId,
    sourceName,
    status: "found" as const,
    hits: [{ pageNumber, chunkIndex: 0, text: "", rank: 1 }],
  };
}

function noMatch(sourceId: string, sourceName: string) {
  return { sourceId, sourceName, status: "no-match" as const };
}

function citation(sourceId: string, sourceName: string, pageNumber: number, quote: string) {
  return { sourceId, sourceName, pageNumber, quote };
}

// Two answers to the first question, because the sources disagree. The follow-up shows how a
// question is understood with the history as context.
function demoHistory(ids: SourceIds): { question: string; result: StoredResult }[] {
  const contract = (page: number) => found(ids.contract, RENT_CONTRACT.fileName, page);
  const contractQuote = citation(
    ids.contract,
    RENT_CONTRACT.fileName,
    CONTRACT_NOTICE_PAGE,
    RENT_CONTRACT_NOTICE_QUOTE,
  );

  return [
    {
      question: FIRST_QUESTION,
      result: {
        status: "answered",
        understood: FIRST_QUESTION,
        rewritten: false,
        sources: [
          contract(CONTRACT_NOTICE_PAGE),
          found(ids.notice, TENANT_NOTICE.fileName, TENANT_NOTICE_PAGE),
          found(ids.amendment, AMENDMENT.fileName, AMENDMENT_PAGE),
        ],
        answers: [
          {
            text: "Die Kündigungsfrist beträgt drei Monate zum Monatsende.",
            citations: [
              contractQuote,
              citation(ids.notice, TENANT_NOTICE.fileName, TENANT_NOTICE_PAGE, TENANT_NOTICE_QUOTE),
            ],
          },
          {
            text: "Die Kündigungsfrist beträgt sechs Monate zum Quartalsende.",
            citations: [
              citation(ids.amendment, AMENDMENT.fileName, AMENDMENT_PAGE, AMENDMENT_QUOTE),
            ],
          },
        ],
      },
    },
    {
      question: FOLLOW_UP,
      result: {
        status: "answered",
        understood: FOLLOW_UP_UNDERSTOOD,
        rewritten: true,
        sources: [
          contract(CONTRACT_NOTICE_PAGE),
          noMatch(ids.notice, TENANT_NOTICE.fileName),
          noMatch(ids.amendment, AMENDMENT.fileName),
        ],
        answers: [
          { text: "Ja, die Frist gilt für beide Vertragsparteien.", citations: [contractQuote] },
        ],
      },
    },
  ];
}

// A document that cannot be made ready ends the whole attempt: the caller cleans up.
async function importDemo(
  notebookId: string,
  { fileName, document }: DemoDocument,
  deps: DemoDeps,
): Promise<string> {
  const sourceId = await deps.sources.importPdf(notebookId, fileName, writeTextPdf(document));
  if (!sourceId) throw new Error(`The demo document ${fileName} could not be made ready`);
  return sourceId;
}

async function fill(notebookId: string, deps: DemoDeps): Promise<void> {
  const ids = {
    contract: await importDemo(notebookId, RENT_CONTRACT, deps),
    notice: await importDemo(notebookId, TENANT_NOTICE, deps),
    amendment: await importDemo(notebookId, AMENDMENT, deps),
  };
  for (const { question, result } of demoHistory(ids)) {
    await deps.history.append(notebookId, question, result);
  }
}

export async function createDemoNotebook(deps: DemoDeps): Promise<CreateDemoResult> {
  let notebookId: string;
  try {
    notebookId = (await deps.notebooks.create(DEMO_NOTEBOOK_NAME)).id;
  } catch {
    return { status: "unavailable" };
  }

  try {
    await fill(notebookId, deps);
    return { status: "created", notebookId };
  } catch {
    // Falls through to the clean-up: whatever failed, the notebook must not stay half-filled.
  }
  await deps.notebooks.discard(notebookId).catch(() => undefined);
  return { status: "unavailable" };
}
