import { pathToFileURL } from 'url';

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
  const dynamicImport = new Function(
    'specifier',
    'return import(specifier)',
  ) as (specifier: string) => Promise<{ PDFParse: any }>;
  const resolved = pathToFileURL(require.resolve('pdf-parse')).href;
  const { PDFParse } = await dynamicImport(resolved);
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
