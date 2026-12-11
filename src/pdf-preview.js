import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const dataPath = import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : '/pdf-data/';

export async function openPdf(bytes) {
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: dataPath + 'cmaps/',
    cMapPacked: true,
    iccUrl: dataPath + 'iccs/',
    standardFontDataUrl: dataPath + 'standard_fonts/',
    wasmUrl: dataPath + 'wasm/',
    isEvalSupported: false,
    stopAtErrors: true,
  });
  try {
    return await task.promise;
  } catch (error) {
    await task.destroy();
    if (error.name === 'PasswordException') throw new Error('Open an unlocked copy of this PDF.');
    throw new Error('This file could not be opened as a PDF.');
  }
}

export async function renderPage(document, index, canvas, cssWidth, ratio = devicePixelRatio || 1) {
  const page = await document.getPage(index);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(cssWidth * Math.min(ratio, 2.5) / base.width, 3200 / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return base;
}
