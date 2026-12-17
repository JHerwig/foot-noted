export type PdfOptions = {
  // PDF date string as found in the document information dictionary, e.g. "D:20240102030405Z".
  infoCreationDate?: string;
  // ISO date as found in the XMP metadata, e.g. "2023-05-06T07:08:09Z".
  xmpCreateDate?: string;
  // Adds an encryption dictionary whose password check fails for the empty password, so that
  // readers ask for a password. The content is not actually encrypted.
  passwordProtected?: boolean;
  // In points. Text beyond the page edge is dropped by pdf.js, so long lines need a wide page.
  pageWidth?: number;
};

const DEFAULT_PAGE_WIDTH = 300;

function escapeText(text: string): string {
  return text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

// A small but valid PDF with one line of text per page (an empty string gives a page without
// any text, like a scan). Built here so that the tests need no binary fixtures.
export function makePdf(pages: string[], options: PdfOptions = {}): Uint8Array {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body) && objects.length;

  const catalogNumber = 1;
  const pagesNumber = 2;
  const fontNumber = 3;
  objects.length = 3;
  const kids: number[] = [];

  for (const text of pages) {
    const content = text ? `BT /F1 12 Tf 20 100 Td (${escapeText(text)}) Tj ET` : "";
    const contentNumber = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const pageNumber = add(
      `<< /Type /Page /Parent ${pagesNumber} 0 R /MediaBox [0 0 ${options.pageWidth ?? DEFAULT_PAGE_WIDTH} 200] /Contents ${contentNumber} 0 R /Resources << /Font << /F1 ${fontNumber} 0 R >> >> >>`,
    );
    kids.push(pageNumber);
  }

  let metadataEntry = "";
  if (options.xmpCreateDate) {
    const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreateDate>${options.xmpCreateDate}</xmp:CreateDate></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
    const metadataNumber = add(
      `<< /Type /Metadata /Subtype /XML /Length ${xmp.length} >>\nstream\n${xmp}\nendstream`,
    );
    metadataEntry = ` /Metadata ${metadataNumber} 0 R`;
  }

  let infoEntry = "";
  if (options.infoCreationDate) {
    const infoNumber = add(`<< /CreationDate (${options.infoCreationDate}) >>`);
    infoEntry = ` /Info ${infoNumber} 0 R`;
  }

  let encryptEntry = "";
  if (options.passwordProtected) {
    const hex = "ab".repeat(32);
    const encryptNumber = add(`<< /Filter /Standard /V 1 /R 2 /O <${hex}> /U <${hex}> /P -4 >>`);
    encryptEntry = ` /Encrypt ${encryptNumber} 0 R /ID [<00112233445566778899aabbccddeeff> <00112233445566778899aabbccddeeff>]`;
  }

  objects[catalogNumber - 1] = `<< /Type /Catalog /Pages ${pagesNumber} 0 R${metadataEntry} >>`;
  objects[pagesNumber - 1] =
    `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  objects[fontNumber - 1] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = body.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries.join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogNumber} 0 R${infoEntry}${encryptEntry} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  // Latin-1: one character is one byte, so offsets and lengths above are byte positions.
  return Uint8Array.from(body, (character) => character.charCodeAt(0) & 0xff);
}
