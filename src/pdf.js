import { PDFDocument, concatTransformationMatrix, popGraphicsState, pushGraphicsState } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import regularUrl from './assets/NotoSans-Regular.ttf?url';
import boldUrl from './assets/NotoSans-Bold.ttf?url';

import { baseline, fitText, makeEventPermit, pdfColor, qrData } from '../shared/event-template.js';
export { qrData, sampleName, sampleRegions } from '../shared/event-template.js';

const fontFiles = new Map();

function loadFont(bold) {
  const url = bold ? boldUrl : regularUrl;
  if (!fontFiles.has(url)) {
    fontFiles.set(url, fetch(url)
      .then(response => {
        if (!response.ok) throw new Error('The editor font could not load.');
        return response.arrayBuffer();
      })
      .catch(error => {
        fontFiles.delete(url);
        throw error;
      }));
  }
  return fontFiles.get(url);
}

export const makeSample = (fields, verificationUrl, published) => makeEventPermit(loadFont, fields, verificationUrl, published);

export async function exportPdf(bytes, source, edits) {
  if (!edits.length) return bytes;
  const document = await PDFDocument.load(bytes);
  document.registerFontkit(fontkit);
  const pages = document.getPages();
  const fonts = new Map();
  const frames = new Map();

  for (const edit of edits) {
    const page = pages[edit.page - 1];
    if (!frames.has(edit.page)) {
      frames.set(edit.page, (await source.getPage(edit.page)).getViewport({ scale: 1 }));
    }
    const frame = frames.get(edit.page);
    const { x, y, w, h } = edit.box;
    const boxWidth = w * frame.width;
    const boxHeight = h * frame.height;
    const left = x * frame.width;
    const bottom = (y + h) * frame.height;
    const [ox, oy] = frame.convertToPdfPoint(left, bottom);
    const [xx, xy] = frame.convertToPdfPoint(left + 1, bottom);
    const [yx, yy] = frame.convertToPdfPoint(left, bottom - 1);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(xx - ox, xy - oy, yx - ox, yy - oy, ox, oy));
    const overhang = edit.fixed && edit.kind === 'text' ? 4 : 0;
    page.drawRectangle({
      x: -overhang, y: 0, width: boxWidth + 2 * overhang, height: boxHeight,
      color: pdfColor(edit.background || '#ffffff'),
    });

    if (edit.kind === 'qr') {
      const size = Math.min(boxWidth, boxHeight);
      const image = await document.embedPng(await qrData(edit.value));
      page.drawImage(image, { x: (boxWidth - size) / 2, y: (boxHeight - size) / 2, width: size, height: size });
    } else {
      const weight = Boolean(edit.bold);
      if (!fonts.has(weight)) fonts.set(weight, await document.embedFont(await loadFont(weight), { subset: true }));
      const font = fonts.get(weight);
      const padding = edit.fixed ? 0 : Math.min(4, boxWidth * 0.05);
      const size = fitText(font, edit.value, edit.size, boxWidth - 2 * padding, boxHeight - 2 * padding);
      page.drawText(edit.value, {
        x: padding, y: baseline(font, size, boxHeight), size, font, color: pdfColor(edit.color || ink),
      });
    }
    page.pushOperators(popGraphicsState());
  }
  return document.save();
}
