import { PDFDict, PDFDocument, PDFName, StandardFonts, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb } from 'pdf-lib';

const label = 'USER-SHARED COPY';
const verification = 'Verify official documents with the original issuer.';
const footerHeight = 29;

function pageFooter({ x, y, width, height }, rotation) {
  switch (rotation) {
    case 90:
      return { box: { x, y, width: width + footerHeight, height }, matrix: [0, 1, -1, 0, x + width + footerHeight, y], width: height };
    case 180:
      return { box: { x, y, width, height: height + footerHeight }, matrix: [-1, 0, 0, -1, x + width, y + height + footerHeight], width };
    case 270:
      return { box: { x: x - footerHeight, y, width: width + footerHeight, height }, matrix: [0, -1, 1, 0, x - footerHeight, y + height], width: height };
    default:
      return { box: { x, y: y - footerHeight, width, height: height + footerHeight }, matrix: [1, 0, 0, 1, x, y - footerHeight], width };
  }
}

function visibleBox(media, crop) {
  const x = Math.max(media.x, crop.x);
  const y = Math.max(media.y, crop.y);
  const width = Math.min(media.x + media.width, crop.x + crop.width) - x;
  const height = Math.min(media.y + media.height, crop.y + crop.height) - y;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error('The PDF contains an invalid page boundary.');
  }
  return { x, y, width, height };
}

export async function makeSharedPdf(bytes) {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  document.catalog.delete(PDFName.of('OpenAction'));
  document.catalog.delete(PDFName.of('AA'));
  document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict)?.delete(PDFName.of('JavaScript'));
  const [regular, bold] = await Promise.all([
    document.embedFont(StandardFonts.Helvetica),
    document.embedFont(StandardFonts.HelveticaBold),
  ]);
  const pages = document.getPages();
  if (!pages.length) throw new Error('The PDF has no pages.');
  for (const page of pages) {
    page.node.delete(PDFName.of('AA'));
    const media = page.getMediaBox();
    const rotation = (page.getRotation().angle + 360) % 360;
    const { box, matrix, width } = pageFooter(visibleBox(media, page.getCropBox()), rotation);
    const left = Math.min(media.x, box.x);
    const bottom = Math.min(media.y, box.y);
    const right = Math.max(media.x + media.width, box.x + box.width);
    const top = Math.max(media.y + media.height, box.y + box.height);
    page.setMediaBox(left, bottom, right - left, top - bottom);
    page.setCropBox(box.x, box.y, box.width, box.height);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix));
    page.drawRectangle({ x: 0, y: 0, width, height: footerHeight, color: rgb(.15, .13, .26) });
    const padding = Math.min(10, width / 10);
    const textWidth = width - 2 * padding;
    const labelSize = Math.min(9, textWidth / bold.widthOfTextAtSize(label, 1));
    const verificationSize = Math.min(7.5, textWidth / regular.widthOfTextAtSize(verification, 1));
    page.drawText(label, { x: padding, y: 16, size: labelSize, font: bold, color: rgb(1, 1, 1) });
    page.drawText(verification, { x: padding, y: 5, size: verificationSize, font: regular, color: rgb(.86, .83, .96) });
    page.pushOperators(popGraphicsState());
  }
  return document.save({ updateFieldAppearances: false });
}
