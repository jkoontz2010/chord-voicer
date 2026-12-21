/* A picture of one PDF page. On the iPad the app's own native module (modules/pdfpage) draws it with PDFKit.
   In a desktop browser, used only to look at the screens during development, pdf.js draws it as the website does. */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const Native: any = Platform.OS === 'ios' ? requireOptionalNativeModule('PdfPage') : null;
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/';
let lib: any = null, webDoc: { bytes: Uint8Array; doc: any } | null = null;

export type PageImage = { uri: string; width: number; height: number };
export const canDraw = () => !!Native || Platform.OS === 'web';

export async function renderPage(src: { uri: string; bytes: Uint8Array }, page: number, width: number): Promise<PageImage | null> {
  if (Native) return Native.render(src.uri, page, Math.round(width));
  if (Platform.OS !== 'web') return null;
  if (!lib) {
    /* loaded by address at run time, so the bundler does not try to package it */
    lib = await (new Function('u', 'return import(u)'))(PDFJS + 'pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
  }
  if (!webDoc || webDoc.bytes !== src.bytes) webDoc = { bytes: src.bytes, doc: await lib.getDocument({ data: src.bytes.slice(0) }).promise };
  const p = await webDoc.doc.getPage(page + 1), vp = p.getViewport({ scale: width / p.getViewport({ scale: 1 }).width });
  const cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
  await p.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp }).promise;
  return { uri: cv.toDataURL('image/png'), width: cv.width, height: cv.height };
}
