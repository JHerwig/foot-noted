// Runs in its own Node process (see pdf-extractor.ts). Reads a PDF from stdin and writes the result
// as JSON to stdout. Kept free of path aliases, because Node runs this file directly through its
// type stripping.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

type ExtractedPage = { pageNumber: number; text: string };
type DateOrigin = "xmp" | "info";
type WorkerOutput =
  | {
      status: "extracted";
      pageCount: number;
      pages: ExtractedPage[];
      originalDate: { iso: string; origin: DateOrigin } | null;
    }
  | { status: "failed"; reason: "corrupt" | "encrypted" | "too-many-pages" | "unknown" };

const maxPages = Number(process.argv[2]);

async function readStdin(): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return new Uint8Array(Buffer.concat(chunks));
}

// PDF dates look like D:YYYYMMDDHHmmSSOHH'mm' with everything after the year optional.
function parsePdfDate(raw: string): string | null {
  const match = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(Z|[+-]\d{2}'?\d{2}'?)?/.exec(
    raw,
  );
  if (!match) return null;
  const [, year, month = "01", day = "01", hour = "00", minute = "00", second = "00", zone = "Z"] =
    match;
  const offset = zone === "Z" ? "Z" : `${zone.slice(0, 3)}:${zone.slice(-3, -1) || zone.slice(-2)}`;
  const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}${offset}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function xmpCreateDate(xmp: string): string | null {
  const raw = /<xmp:CreateDate>([^<]+)<\/xmp:CreateDate>/.exec(xmp)?.[1];
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function failureFor(error: unknown): "corrupt" | "encrypted" | "unknown" {
  const name = error instanceof Error ? error.name : "";
  if (name === "PasswordException") return "encrypted";
  if (name === "InvalidPDFException" || name === "FormatError" || name === "MissingPDFException") {
    return "corrupt";
  }
  return "unknown";
}

async function extract(data: Uint8Array): Promise<WorkerOutput> {
  const loading = getDocument({
    data,
    useSystemFonts: false,
    verbosity: 0,
  });
  const document = await loading.promise;

  if (document.numPages > maxPages) return { status: "failed", reason: "too-many-pages" };

  const pages: ExtractedPage[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
      .join("")
      .replace(/[ \t]+/g, " ")
      .trim();
    pages.push({ pageNumber, text });
    page.cleanup();
  }

  const { info, metadata } = await document.getMetadata();
  const xmp = metadata ? xmpCreateDate(metadata.getRaw()) : null;
  const infoRaw = (info as { CreationDate?: string }).CreationDate;
  const infoDate = infoRaw ? parsePdfDate(infoRaw) : null;
  const originalDate = xmp
    ? { iso: xmp, origin: "xmp" as const }
    : infoDate
      ? { iso: infoDate, origin: "info" as const }
      : null;

  return { status: "extracted", pageCount: document.numPages, pages, originalDate };
}

try {
  const output = await extract(await readStdin());
  process.stdout.write(JSON.stringify(output));
} catch (error) {
  const output: WorkerOutput = { status: "failed", reason: failureFor(error) };
  process.stdout.write(JSON.stringify(output));
}
