import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';

export async function makeSharedPdf(bytes) {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  
  // Remove potentially malicious or unwanted actions/scripts
  document.catalog.delete(PDFName.of('OpenAction'));
  document.catalog.delete(PDFName.of('AA'));
  document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict)?.delete(PDFName.of('JavaScript'));
  
  const pages = document.getPages();
  if (!pages.length) throw new Error('The PDF has no pages.');
  
  for (const page of pages) {
    page.node.delete(PDFName.of('AA'));
  }
  
  return document.save({ updateFieldAppearances: false });
}
