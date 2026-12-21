/* What a PDF page draws, as the engine's sheetRead expects it. */
export type PdfPage = { glyphs: any[]; lines: any[]; shapes: any[]; texts: any[]; w: number; h: number; images: number };
export function readPdf(bytes: Uint8Array | ArrayBuffer): PdfPage[];
