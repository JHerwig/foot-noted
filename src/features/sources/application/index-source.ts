import { z } from "zod";
import { chunkPages, type Chunk } from "../domain/chunking";
import { detectLanguage, type SearchLanguage } from "../domain/language";
import type { ExtractedPage } from "./process-source";

// How much text decides the language. The start of a document is representative enough.
const LANGUAGE_SAMPLE_CHARS = 20_000;

// Implemented by the infrastructure layer with elevated rights, faked in tests. Throws on failure.
export type IndexStore = {
  readPages(sourceId: string): Promise<ExtractedPage[]>;
  saveChunks(sourceId: string, language: SearchLanguage, chunks: Chunk[]): Promise<void>;
};

export type IndexSourceResult =
  { status: "indexed"; language: SearchLanguage; chunkCount: number } | { status: "failed" };

const idSchema = z.uuid();

// Never throws. A source that could not be indexed stays readable, but a search does not find it.
export async function indexSource(
  sourceId: string,
  deps: { index: IndexStore },
): Promise<IndexSourceResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "failed" };

  try {
    const pages = await deps.index.readPages(sourceId);
    const sample = pages
      .map((page) => page.text)
      .join(" ")
      .slice(0, LANGUAGE_SAMPLE_CHARS);
    const language = detectLanguage(sample);
    const chunks = chunkPages(pages);

    await deps.index.saveChunks(sourceId, language, chunks);
    return { status: "indexed", language, chunkCount: chunks.length };
  } catch {
    return { status: "failed" };
  }
}
