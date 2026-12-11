import { PDFDocument, breakTextIntoLines, concatTransformationMatrix, popGraphicsState, pushGraphicsState } from 'pdf-lib';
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

function drawNote(page, value, font, width, height) {
  const padding = 7;
  const innerWidth = width - 2 * padding;
  const innerHeight = height - 25;
  if (innerWidth < 22 || innerHeight < 10) throw new Error('Draw a larger area for the note.');

  const longest = value.split(/\s+/).reduce((widest, word) => Math.max(widest, font.widthOfTextAtSize(word, 1)), 0);
  let size = Math.min(12, innerWidth / longest);
  let lines;
  while (size >= 6) {
    lines = breakTextIntoLines(value, [' '], innerWidth, line => font.widthOfTextAtSize(line, size));
    if (lines.length * size * 1.25 <= innerHeight) break;
    size -= 0.5;
  }
  if (size < 6) throw new Error('Shorten the note or draw a larger area.');
  fitText(font, value, size, width, height);
  page.drawRectangle({
    x: 0, y: 0, width, height, borderWidth: 0.8,
    color: pdfColor('#fff7da'), borderColor: pdfColor('#a77418'),
  });
  page.drawText('NOTE', { x: padding, y: height - 14, size: 8, font, color: pdfColor('#795011') });
  page.drawText(lines.join('\n'), {
    x: padding, y: height - 21 - size, size, font, lineHeight: size * 1.25, color: pdfColor('#2b2545'),
  });
}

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
    if (edit.kind !== 'note') {
      const overhang = edit.fixed && edit.kind === 'text' ? 4 : 0;
      page.drawRectangle({
        x: -overhang, y: 0, width: boxWidth + 2 * overhang, height: boxHeight,
        color: pdfColor(edit.background || '#ffffff'),
      });
    }

    if (edit.kind === 'qr') {
      const size = Math.min(boxWidth, boxHeight);
      const image = await document.embedPng(await qrData(edit.value));
      page.drawImage(image, { x: (boxWidth - size) / 2, y: (boxHeight - size) / 2, width: size, height: size });
    } else {
      const weight = Boolean(edit.bold);
      if (!fonts.has(weight)) fonts.set(weight, await document.embedFont(await loadFont(weight), { subset: true }));
      const font = fonts.get(weight);
      if (edit.kind === 'note') drawNote(page, edit.value, font, boxWidth, boxHeight);
      else {
        const padding = edit.fixed ? 0 : Math.min(4, boxWidth * 0.05);
        const size = fitText(font, edit.value, edit.size, boxWidth - 2 * padding, boxHeight - 2 * padding);
        page.drawText(edit.value, {
          x: padding, y: baseline(font, size, boxHeight), size, font, color: pdfColor(edit.color || '#1e2334'),
        });
      }
    }
    page.pushOperators(popGraphicsState());
  }
  return document.save();
}
