// A small PDF writer for the demo documents: text only, set in Helvetica on A4 pages. Only
// characters of Latin-1 can be written, which covers German.
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 56;
const FONT_SIZE = 11;
const LEADING = 17;
const MAX_LINE_CHARS = 78;
const LATIN1_MAX = 0xff;

export type PdfPage = { paragraphs: string[] };

export type PdfDocument = {
  pages: PdfPage[];
  createdAt: Date;
};

// Breaks a paragraph into lines at word boundaries.
export function wrapParagraph(paragraph: string, maxChars = MAX_LINE_CHARS): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of paragraph.split(/\s+/).filter(Boolean)) {
    if (current && current.length + 1 + word.length > maxChars) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function escapeText(text: string): string {
  return text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

function pdfDate(date: Date): string {
  const part = (value: number, length = 2) => String(value).padStart(length, "0");
  return `D:${part(date.getUTCFullYear(), 4)}${part(date.getUTCMonth() + 1)}${part(date.getUTCDate())}${part(date.getUTCHours())}${part(date.getUTCMinutes())}${part(date.getUTCSeconds())}Z`;
}

function pageContent(page: PdfPage): string {
  let y = PAGE_HEIGHT - MARGIN;
  const commands: string[] = [];
  for (const paragraph of page.paragraphs) {
    for (const line of wrapParagraph(paragraph)) {
      commands.push(`BT /F1 ${FONT_SIZE} Tf ${MARGIN} ${y} Td (${escapeText(line)}) Tj ET`);
      y -= LEADING;
    }
    // One empty line between paragraphs.
    y -= LEADING;
  }
  return commands.join("\n");
}

export function writeTextPdf(document: PdfDocument): Uint8Array {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);

  // 1 catalog, 2 pages, 3 font, 4 info; then a content stream and a page per page.
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("PLACEHOLDER");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add(`<< /CreationDate (${pdfDate(document.createdAt)}) >>`);

  const kids: number[] = [];
  for (const page of document.pages) {
    const content = pageContent(page);
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const contentNumber = objects.length;
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentNumber} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
    );
    kids.push(objects.length);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = body.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries.join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  // One character is one byte, so the offsets above are byte positions.
  return Uint8Array.from(body, (character) => {
    const code = character.charCodeAt(0);
    if (code > LATIN1_MAX) throw new Error(`Character ${character} is not in Latin-1`);
    return code;
  });
}
