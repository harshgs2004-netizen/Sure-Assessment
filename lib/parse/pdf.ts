import { PDFParse } from "pdf-parse";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 30;

export class PdfInputError extends Error {
  constructor(public readonly code: "INVALID_PDF" | "TOO_MANY_PAGES" | "EMPTY_PDF", message: string) {
    super(message);
    this.name = "PdfInputError";
  }
}

export async function extractPdfText(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  if (bytes.byteLength < 8 || Buffer.from(bytes.subarray(0, 5)).toString("ascii") !== "%PDF-") {
    throw new PdfInputError("INVALID_PDF", "This file does not look like a PDF. Choose a credit report PDF and try again.");
  }
  const parser = new PDFParse({ data: bytes });
  try {
    const info = await parser.getInfo();
    if (info.total > MAX_PDF_PAGES) {
      throw new PdfInputError("TOO_MANY_PAGES", `This PDF has ${info.total} pages. Choose a report with ${MAX_PDF_PAGES} pages or fewer.`);
    }
    const result = await parser.getText();
    const text = result.text.trim();
    if (!text) throw new PdfInputError("EMPTY_PDF", "We could not read any text. Try a text-based PDF or choose a sample profile.");
    return { text, pages: info.total };
  } catch (error) {
    if (error instanceof PdfInputError) throw error;
    throw new PdfInputError("INVALID_PDF", "We could not read this PDF. It may be damaged or password protected.");
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}
