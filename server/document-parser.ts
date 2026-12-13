import { extname } from "node:path";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

const supportedExtensions = new Set([".pdf", ".docx", ".txt", ".md"]);
const pdfMagic = Buffer.from("%PDF-", "ascii");
const docxMagic = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export class UnsupportedDocumentTypeError extends Error {
  constructor() {
    super("unsupported document type");
    this.name = "UnsupportedDocumentTypeError";
  }
}

export class DocumentParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentParseError";
  }
}

export interface ParseDocumentInput {
  buffer: Buffer;
  fileName: string;
}

export interface ParsedDocument {
  text: string;
  pageCount?: number;
}

function startsWith(buffer: Buffer, magic: Buffer): boolean {
  return (
    buffer.length >= magic.length &&
    buffer.subarray(0, magic.length).equals(magic)
  );
}

function normalizeText(text: string): string {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

// Text extraction keeps the original file untouched; masking happens later so
// the two concerns can be tested and changed independently.
export async function parseDocument(
  input: ParseDocumentInput,
): Promise<ParsedDocument> {
  const extension = extname(input.fileName).toLowerCase();

  if (!supportedExtensions.has(extension)) {
    throw new UnsupportedDocumentTypeError();
  }

  let text = "";
  let pageCount: number | undefined;

  if (extension === ".pdf") {
    if (!startsWith(input.buffer, pdfMagic)) {
      throw new DocumentParseError("file is not a pdf document");
    }

    const document = await getDocumentProxy(new Uint8Array(input.buffer));
    const result = await extractText(document, { mergePages: true });

    text = result.text;
    pageCount = result.totalPages;
  } else if (extension === ".docx") {
    if (!startsWith(input.buffer, docxMagic)) {
      throw new DocumentParseError("file is not a docx document");
    }

    const result = await mammoth.extractRawText({ buffer: input.buffer });

    text = result.value;
  } else {
    text = input.buffer.toString("utf8");
  }

  const normalized = normalizeText(text);

  if (normalized.length === 0) {
    throw new DocumentParseError("document has no extractable text");
  }

  return pageCount === undefined
    ? { text: normalized }
    : { text: normalized, pageCount };
}
