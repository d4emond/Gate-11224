import { openPdf, renderPage } from './pdf-preview.js';
import { brand, byId, icon, responseError, status } from './ui.js';

export async function startViewer(root, id) {
  document.title = 'Event permit · Permit Studio';
  root.innerHTML = '<header class="topbar viewer-top">' + brand
    + '<span class="view-only">' + icon('lock-keyhole') + ' View only</span></header>'
    + '<main class="viewer"><div class="viewer-heading"><h1>Event permit</h1>'
    + '<div class="pagination" id="viewer-pages" hidden>'
    + '<button type="button" class="icon-button" id="previous" aria-label="Previous page">' + icon('chevron-left') + '</button>'
    + '<span id="viewer-page-number"></span>'
    + '<button type="button" class="icon-button" id="next" aria-label="Next page">' + icon('chevron-right') + '</button>'
    + '</div></div><p class="viewer-status" id="viewer-status" role="status">Opening permit…</p>'
    + '<div class="viewer-paper" id="viewer-paper" hidden></div></main>';
  const paper = byId('viewer-paper');
  const message = byId('viewer-status');
  try {
    if (!id) throw new Error('This permit link could not be found.');
    const response = await fetch('/api/permits?id=' + id);
    if (!response.ok) throw new Error(await responseError(response, 'The permit could not open.'));
    const documentPdf = await openPdf(new Uint8Array(await response.arrayBuffer()));
    let page = 1;
    let renderNumber = 0;
    const previous = byId('previous');
    const next = byId('next');
    byId('viewer-pages').hidden = documentPdf.numPages < 2;
    async function draw() {
      const current = ++renderNumber;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-label', 'Permit page ' + page);
      previous.disabled = page <= 1;
      next.disabled = page >= documentPdf.numPages;
      byId('viewer-page-number').textContent = page + ' / ' + documentPdf.numPages;
      try {
        await renderPage(documentPdf, page, canvas, Math.min(800, Math.max(300, innerWidth - 32)));
        if (current !== renderNumber) return;
        paper.replaceChildren(canvas);
        paper.hidden = false;
        status(message, '');
      } catch (error) {
        if (current === renderNumber) status(message, 'This page could not be displayed.', true);
      }
    }
    previous.addEventListener('click', () => { page--; draw(); });
    next.addEventListener('click', () => { page++; draw(); });
    await draw();
  } catch (error) {
    status(message, error.message, true);
  }
}
