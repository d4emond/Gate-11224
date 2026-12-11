import { PDFDocument, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import regularUrl from './assets/NotoSans-Regular.ttf?url';
import boldUrl from './assets/NotoSans-Bold.ttf?url';

export const sampleName = 'Northline Admin Permit.pdf';
const width = 500;
const height = 632;
const ink = '#1e2334';
const muted = '#626a80';
const purple = '#5343c8';
const sampleUrl = 'https://example.org/northline';
const fontFiles = new Map();

const sampleFields = [
  { id: 'event', kind: 'text', label: 'Event name', value: 'Northline Night Market', x: 36, y: 78, w: 425, h: 51, size: 33, color: '#ffffff', background: '#242048', bold: true },
  { id: 'name', kind: 'text', label: 'Permit holder', value: 'Jordan Lee', x: 36, y: 251, w: 241, h: 36, size: 27, bold: true },
  { id: 'role', kind: 'text', label: 'Role', value: 'Event administrator', x: 36, y: 289, w: 235, h: 26, size: 15 },
  { id: 'dates', kind: 'text', label: 'Valid dates', value: '18–19 December 2026', x: 36, y: 365, w: 205, h: 25, size: 14, bold: true },
  { id: 'zones', kind: 'text', label: 'Access zones', value: 'Operations, staff entry', x: 253, y: 365, w: 212, h: 25, size: 14, bold: true },
  { id: 'reference', kind: 'text', label: 'Permit reference', value: 'NLM-ADM-001', x: 36, y: 493, w: 243, h: 29, size: 17, bold: true },
  { id: 'qr', kind: 'qr', label: 'Verification QR', value: sampleUrl, x: 354, y: 456, w: 108, h: 108 },
];

export const sampleRegions = sampleFields.map(({ x, y, w, h, ...field }) => ({
  ...field,
  box: { x: x / width, y: y / height, w: w / width, h: h / height },
  page: 1,
}));

function pdfColor(hex) {
  return rgb(...[1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16) / 255));
}

async function embedFont(document, bold) {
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
  return document.embedFont(await fontFiles.get(url), { subset: true });
}

function baseline(font, size, h) {
  const ascent = font.heightAtSize(size, { descender: false });
  const descent = font.heightAtSize(size) - ascent;
  return (h - ascent + descent) / 2;
}

export function qrData(value) {
  return QRCode.toDataURL(value, { errorCorrectionLevel: 'M', margin: 4, scale: 5 });
}

export async function makeSample() {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  document.setTitle('Northline Night Market | Event Admin Permit');
  const [regular, bold] = await Promise.all([embedFont(document, false), embedFont(document, true)]);
  const page = document.addPage([width, height]);
  const rect = (x, y, w, h, color) => page.drawRectangle({ x, y: height - y - h, width: w, height: h, color: pdfColor(color) });
  const line = (x, y, endX, endY, color, thickness = 1) => page.drawLine({
    start: { x, y: height - y }, end: { x: endX, y: height - endY }, color: pdfColor(color), thickness,
  });
  const text = (value, x, y, size, color, font = regular) => page.drawText(value, {
    x, y: height - y, size, color: pdfColor(color), font,
  });

  rect(0, 0, width, height, '#ffffff');
  rect(0, 0, width, 185, '#242048');
  rect(0, 185, width, 5, '#8975f3');
  for (let i = 0; i < 7; i++) {
    line(351 + i * 22, 0, 470 + i * 22, 79, '#393067');
    line(334 + i * 22, 130, 449 + i * 22, 185, '#393067');
  }
  rect(36, 31, 29, 29, '#8875f4');
  line(44, 50, 52, 40, '#ffffff', 2.4);
  line(51, 52, 58, 43, '#ffffff', 2.4);
  text('N O R T H L I N E   E V E N T S', 75, 49, 9, '#f1eeff', bold);
  text('EVENT ADMIN PERMIT', 36, 150, 11, '#c8bbff', bold);

  text('PERMIT HOLDER', 36, 244, 10, purple, bold);
  rect(328, 257, 136, 31, '#eeeafd');
  text('STAFF ACCESS', 348, 276, 10, '#4735af', bold);
  line(36, 334, 464, 334, '#e7e6f0');
  text('VALID DATES', 36, 359, 9, muted, bold);
  text('ACCESS ZONES', 253, 359, 9, muted, bold);
  line(36, 420, 464, 420, '#e7e6f0');
  text('PERMIT REFERENCE', 36, 482, 9, muted, bold);
  text('Scan to open the digital copy.', 36, 546, 11, muted);
  line(36, 588, 464, 588, '#e7e6f0');
  text('NORTHLINE EVENTS', 36, 610, 9, muted, bold);
  text('EVENT OPERATIONS', 370, 610, 9, muted, bold);

  for (const field of sampleFields) {
    if (field.kind === 'qr') {
      const image = await document.embedPng(await qrData(field.value));
      page.drawImage(image, { x: field.x, y: height - field.y - field.h, width: field.w, height: field.h });
    } else {
      const font = field.bold ? bold : regular;
      text(field.value, field.x, field.y + field.h - baseline(font, field.size, field.h),
        field.size, field.color || ink, font);
    }
  }
  return document.save();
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
      if (!fonts.has(weight)) fonts.set(weight, await embedFont(document, weight));
      const font = fonts.get(weight);
      const coverage = new Set(font.getCharacterSet());
      if ([...edit.value].some(character => !coverage.has(character.codePointAt(0)))) {
        throw new Error('The replacement contains a character this font does not support.');
      }
      const padding = edit.fixed ? 0 : Math.min(4, boxWidth * 0.05);
      const size = Math.min(edit.size,
        (boxWidth - 2 * padding) / font.widthOfTextAtSize(edit.value, 1),
        (boxHeight - 2 * padding) / font.heightAtSize(1));
      page.drawText(edit.value, {
        x: padding, y: baseline(font, size, boxHeight), size, font, color: pdfColor(edit.color || ink),
      });
    }
    page.pushOperators(popGraphicsState());
  }
  return document.save();
}
