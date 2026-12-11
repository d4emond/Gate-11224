import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';

export const sampleName = 'Event Admin Permit.pdf';
const width = 500;
const height = 632;
const ink = '#1e2334';
const muted = '#626a80';
const purple = '#5343c8';

const sampleFields = [
  { id: 'organizer', kind: 'text', label: 'Event organizer', value: '', placeholder: 'Organizer name', x: 75, y: 37, w: 245, h: 17, size: 9, color: '#f1eeff', background: '#242048', bold: true },
  { id: 'event', kind: 'text', label: 'Event name', value: '', placeholder: 'Your event name', required: true, x: 36, y: 78, w: 425, h: 51, size: 33, color: '#ffffff', background: '#242048', bold: true },
  { id: 'name', kind: 'text', label: 'Permit holder', value: '', placeholder: 'Add a name', x: 36, y: 251, w: 241, h: 36, size: 27, bold: true },
  { id: 'role', kind: 'text', label: 'Role', value: 'Event administrator', x: 36, y: 289, w: 235, h: 26, size: 15 },
  { id: 'dates', kind: 'text', label: 'Valid dates', value: '', placeholder: 'Add dates', x: 36, y: 365, w: 205, h: 25, size: 14, bold: true },
  { id: 'zones', kind: 'text', label: 'Access zones', value: '', placeholder: 'Add access zones', x: 253, y: 365, w: 212, h: 25, size: 14, bold: true },
  { id: 'reference', kind: 'text', label: 'Permit reference', value: '', placeholder: 'Add a reference', x: 36, y: 493, w: 243, h: 29, size: 17, bold: true },
  { id: 'qr', kind: 'qr', label: 'Permit QR', value: '', x: 354, y: 456, w: 108, h: 108 },
];

export const sampleRegions = sampleFields.map(({ x, y, w, h, ...field }) => ({
  ...field,
  box: { x: x / width, y: y / height, w: w / width, h: h / height },
  page: 1,
}));

export function pdfColor(hex) {
  return rgb(...[1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16) / 255));
}

export function baseline(font, size, h) {
  const ascent = font.heightAtSize(size, { descender: false });
  const descent = font.heightAtSize(size) - ascent;
  return (h - ascent + descent) / 2;
}

export function qrData(value) {
  return QRCode.toDataURL(value, { errorCorrectionLevel: 'M', margin: 4, scale: 5 });
}

export function fitText(font, value, size, width, height) {
  const coverage = new Set(font.getCharacterSet());
  if ([...value].some(character => !coverage.has(character.codePointAt(0)))) {
    throw new Error('The replacement contains a character this font does not support.');
  }
  return Math.min(size, width / font.widthOfTextAtSize(value, 1), height / font.heightAtSize(1));
}

export async function makeEventPermit(loadFont, updates = {}, verificationUrl, published = false) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const event = updates.event?.value;
  const organizer = updates.organizer?.value;
  document.setTitle(event ? event + ' | Event Admin Permit' : 'Event Admin Permit');
  if (organizer) document.setAuthor(organizer);
  const [regular, bold] = await Promise.all([false, true].map(async weight =>
    document.embedFont(await loadFont(weight), { subset: true })));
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
  text('EVENT ADMIN PERMIT', 36, 150, 11, '#c8bbff', bold);

  text('PERMIT HOLDER', 36, 244, 10, purple, bold);
  rect(328, 257, 136, 31, '#eeeafd');
  text('STAFF ACCESS', 348, 276, 10, '#4735af', bold);
  line(36, 334, 464, 334, '#e7e6f0');
  text('VALID DATES', 36, 359, 9, muted, bold);
  text('ACCESS ZONES', 253, 359, 9, muted, bold);
  line(36, 420, 464, 420, '#e7e6f0');
  text('PERMIT REFERENCE', 36, 482, 9, muted, bold);
  if (verificationUrl) text('Scan to open the digital copy.', 36, 546, 11, muted);
  line(36, 588, 464, 588, '#e7e6f0');
  text('EVENT ADMIN PERMIT', 36, 610, 9, muted, bold);
  text('EVENT OPERATIONS', 370, 610, 9, muted, bold);

  for (const original of sampleFields) {
    const field = { ...original, ...updates[original.id] };
    if (field.kind === 'qr') {
      if (verificationUrl) {
        const image = await document.embedPng(await qrData(verificationUrl));
        page.drawImage(image, { x: field.x, y: height - field.y - field.h, width: field.w, height: field.h });
      } else {
        rect(field.x, field.y, field.w, field.h, '#f6f4ff');
        text('QR added on publish', field.x + 10, field.y + 57, 8.5, purple);
      }
    } else {
      const value = field.value || (!published && field.placeholder);
      if (!value) continue;
      const font = field.bold ? bold : regular;
      const size = fitText(font, value, field.size, field.w, field.h);
      const color = field.value ? field.color || ink : field.background ? '#c8bbff' : muted;
      text(value, field.x, field.y + field.h - baseline(font, size, field.h), size, color, font);
    }
  }
  return document.save();
}
