export interface ExtractedPdf {
  text: string;
  numpages: number;
}

/**
 * Extracts readable text and page count from a PDF buffer using pdf-parse v2.
 */
export async function extractTextFromPdfBuffer(
  buffer: Buffer,
): Promise<ExtractedPdf> {
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return {
      text: result.text || '',
      numpages: result.total || 1,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to extract text from PDF: ${message}`);
  } finally {
    await parser.destroy().catch(() => {});
  }
}
