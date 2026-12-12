import { maxPublishBytes } from '../shared/limits.js';
import { brand, byId, icon, responseError, status } from './ui.js';
import { setupStirling, stirlingDialog, stirlingLauncher } from './stirling.js';

const editTools = {
  text: { title: 'Replace text', icon: 'type' },
  qr: { title: 'Replace QR code', icon: 'qr-code' },
  note: { title: 'Add note', icon: 'message-square-text' },
};

const editorMarkup = () => `
  <header class="topbar">
    ${brand}
    <span class="top-divider"></span><span class="workspace-label">PDF editor</span>
    <div class="top-actions">
      <button type="button" class="button quiet" id="download" disabled>${icon('download')} <span>Download PDF</span></button>
      <button type="button" class="button primary" id="publish" disabled>${icon('link-2')} <span>Publish link</span></button>
    </div>
  </header>
  <main class="workspace">
    <aside class="left-panel" aria-label="Document and editing tools">
      <section class="left-section">
        <h2>Document</h2>
        <div class="file-card" id="file-card" hidden><span class="file-symbol">${icon('file-text')}</span>
          <div><div id="filename" class="file-name"></div><div id="file-meta" class="muted small"></div></div>
        </div>
        <input id="file" type="file" accept="application/pdf,.pdf" hidden>
        <button type="button" class="button quiet full" id="open-file">${icon('file-up')} Open PDF</button>
        <button type="button" class="button plain full" id="new-permit">New event permit</button>
        ${stirlingLauncher}
      </section>
      <section class="left-section tool-section">
        <h2>Editing tools</h2>
        ${Object.entries(editTools).map(([kind, tool]) => `
          <button type="button" class="tool" id="${kind}-tool" aria-pressed="false" disabled>
            <span class="tool-icon">${icon(tool.icon)}</span><span>${tool.title}</span>
          </button>
        `).join('')}
        <button type="button" class="tool" id="undo" disabled>
          <span class="tool-icon">${icon('undo-2')}</span><span>Undo last edit</span>
        </button>
      </section>
      <div class="left-footer"><button type="button" class="button plain full" id="logout">${icon('log-out')} Sign out</button></div>
    </aside>
    <section class="document-area" aria-label="PDF preview">
      <div class="document-bar" id="page-controls" hidden>
        <div class="pagination">
          <button type="button" class="icon-button" id="prev-page" aria-label="Previous page" disabled>${icon('chevron-left')}</button>
          <span id="page-number">Page 1 of 1</span>
          <button type="button" class="icon-button" id="next-page" aria-label="Next page" disabled>${icon('chevron-right')}</button>
        </div>
        <div class="pagination zoom">
          <button type="button" class="icon-button" id="zoom-out" aria-label="Zoom out">${icon('minus')}</button>
          <span id="zoom-level">Fit</span>
          <button type="button" class="icon-button" id="zoom-in" aria-label="Zoom in">${icon('plus')}</button>
          <button type="button" class="icon-button fit-button" id="fit" aria-label="Fit page" title="Fit page">${icon('maximize')}</button>
        </div>
      </div>
      <div id="stage" class="stage">
        <div id="stage-content" class="stage-content">
          <div id="paper" class="paper" hidden>
            <div id="canvas-holder"></div><div id="regions" class="regions"></div>
          </div>
          <div id="empty-stage" class="empty-stage">
            <span class="entry-mark">${icon('file-text')}</span>
            <h1>Open your own PDF</h1>
            <button type="button" class="button primary" id="choose-pdf">${icon('file-up')} Choose PDF</button>
          </div>
          <p id="preview-status" class="preview-status" role="status" hidden></p>
        </div>
      </div>
    </section>
    <aside class="inspector" aria-label="Edit selection">
      <div class="inspector-body" id="edit-controls" hidden>
        <div class="inspector-icon" id="inspector-icon"></div>
        <h2 id="inspector-title"></h2>
        <p class="muted" id="inspector-help"></p>
        <div id="selection" class="selection" hidden>${icon('square-dashed')}<span id="selection-name"></span></div>
        <form id="edit-form" hidden>
          <label for="replacement" id="replacement-label"></label>
          <input id="replacement" type="text" maxlength="768" required>
          <div id="text-options" class="options">
            <div><label for="size">Size</label><div class="input-unit"><input id="size" type="number" min="4" max="144" required><span>pt</span></div></div>
            <div><label for="color">Text color</label><div class="color-input"><input id="color" type="color"><span id="color-name"></span></div></div>
          </div>
          <button type="submit" id="apply" class="button primary full">${icon('check')} Apply to page</button>
        </form>
        <button type="button" id="remove-note" class="button quiet full" hidden>Remove note</button>
        <p id="edit-status" class="form-status" role="status" hidden></p>
      </div>
      <div id="edit-note" class="note">${icon('info')}<span>Text replacements cover the original text on the page.</span></div>
    </aside>
  </main>
  <dialog id="share-dialog" aria-labelledby="share-title">
    <div class="dialog-heading"><span class="entry-mark">${icon('link-2')}</span>
      <button type="button" class="icon-button" id="close-share" aria-label="Close">${icon('x')}</button></div>
    <h2 id="share-title">Publish PDF</h2>
    <form id="publish-form">
      <p class="muted" id="publish-help"></p>
      <label class="check-label" id="share-qr-option"><input id="print-share-qr" type="checkbox" checked> Add a sharing QR to the first page</label>
      <p id="share-status" class="form-status" role="status" hidden></p>
      <button type="submit" class="button primary full" id="create-link">${icon('link-2')} Create view-only link</button>
    </form>
    <section id="share-result" hidden>
      <img id="share-qr" width="146" height="146" alt="QR code for the published permit">
      <label for="share-url">View-only link</label>
      <div class="share-url-row"><input id="share-url" type="url" readonly>
        <button type="button" class="icon-button" id="copy-link" aria-label="Copy link" title="Copy link">${icon('copy')}</button></div>
      <div class="share-actions"><a class="button quiet" id="download-qr" download="permit-qr.png">${icon('download')} Save QR</a>
        <a class="button primary" id="open-viewer" target="_blank" rel="noopener noreferrer">${icon('external-link')} Open PDF</a></div>
      <p id="copy-status" class="form-status" role="status" hidden></p>
    </section>
  </dialog>
  ${stirlingDialog}`;

export async function startEditor(root) {
  root.innerHTML = editorMarkup();
  setupStirling();
  const paper = byId('paper');
  const stage = byId('stage');
  const form = byId('edit-form');
  const options = byId('text-options');
  const replacement = byId('replacement');
  const dialog = byId('share-dialog');
  const message = byId('edit-status');
  let bytes, original, preview, output;
  let presets = [], edits = [], history = [];
  let active = null;
  let kind = 'text';
  let page = 1;
  let zoom = 1;
  let filename = '';
  let renderNumber = 0;
  let busy = false;
  let inlineInput = null;

  function currentFields() {
    const fields = new Map(presets.map(field => [field.id, field]));
    for (const edit of edits) fields.set(edit.id, edit);
    return [...fields.values()];
  }

  function tools() {
    for (const tool of Object.keys(editTools)) {
      const button = byId(tool + '-tool');
      button.classList.toggle('active', kind === tool);
      button.setAttribute('aria-pressed', String(kind === tool));
      button.disabled = busy || !original;
    }
    byId('undo').disabled = busy || !history.length;
    for (const button of ['download', 'publish']) byId(button).disabled = busy || !original;
    byId('open-file').disabled = busy;
    byId('choose-pdf').disabled = busy;
    byId('new-permit').disabled = busy;
    byId('apply').disabled = busy;
    byId('remove-note').disabled = busy;
  }

  function shape(node, box) {
    Object.assign(node.style, {
      left: box.x * 100 + '%', top: box.y * 100 + '%',
      width: box.w * 100 + '%', height: box.h * 100 + '%',
    });
  }

  function drawRegions() {
    const layer = byId('regions');
    layer.replaceChildren();
    const fields = currentFields().filter(field => field.page === page);
    if (active?.page === page && !fields.some(field => field.id === active.id)) fields.push(active);
    for (const field of fields) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'region';
      button.setAttribute('aria-label', 'Select ' + field.label);
      button.classList.toggle('selected', active?.id === field.id);
      shape(button, field.box);
      button.addEventListener('click', () => {
        select(field);
        if (field.kind === 'note' || (field.fixed && field.kind === 'text')) editOnPage(field);
      });
      layer.append(button);
    }
  }

  function select(field, tool = field?.kind || kind) {
    inlineInput?.remove();
    inlineInput = null;
    active = field;
    kind = tool;
    const isText = kind === 'text';
    const isNote = kind === 'note';
    const details = editTools[kind];
    byId('inspector-icon').innerHTML = icon(details.icon);
    byId('inspector-title').textContent = details.title;
    const selectionHelp = isNote ? 'Write a note for the selected area.'
      : isText ? 'Change the text in the selected area.' : 'Enter a link or text for the new QR code.';
    const documentHelp = isNote ? 'Click an open area or drag a box to place a labeled note.'
      : 'Drag over the area you want to replace on the PDF.';
    byId('inspector-help').textContent = !original ? 'Choose a PDF to start editing.' : field ? selectionHelp : documentHelp;
    byId('selection').hidden = !field;
    byId('selection-name').textContent = field?.label || '';
    form.hidden = !field;
    options.hidden = !isText;
    byId('edit-note').hidden = !original || !isText || Boolean(field?.fixed);
    byId('remove-note').hidden = !isNote || !edits.some(edit => edit.id === field?.id);
    byId('replacement-label').textContent = isNote ? 'Note text' : isText ? 'Replacement text' : 'QR content';
    replacement.placeholder = isNote ? 'Write a note' : isText ? field?.placeholder || '' : 'https://';
    replacement.required = !isText || !field?.fixed || Boolean(field.required);
    replacement.maxLength = isNote ? 360 : 768;
    replacement.value = field?.value || '';
    byId('size').value = field?.size || 14;
    byId('size').required = isText;
    byId('color').value = field?.color || '#1e2334';
    byId('color-name').textContent = byId('color').value.toUpperCase();
    status(message, '');
    tools();
    drawRegions();
  }

  function editOnPage(field) {
    if (busy) return;
    const input = document.createElement('input');
    input.className = 'inline-edit';
    input.setAttribute('aria-label', 'Edit ' + field.label + ' on page');
    input.value = field.value;
    input.placeholder = field.placeholder || '';
    input.maxLength = replacement.maxLength;
    shape(input, field.box);
    paper.append(input);
    inlineInput = input;
    input.focus();
    input.select();
    input.addEventListener('input', () => { replacement.value = input.value; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        select(field);
        byId('regions').querySelector('.selected')?.focus();
      }
    });
  }

  async function draw() {
    if (!original) return;
    const current = ++renderNumber;
    const documentPdf = preview || original;
    const index = page;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'PDF page ' + index);
    byId('page-number').textContent = 'Page ' + index + ' of ' + documentPdf.numPages;
    byId('prev-page').disabled = index <= 1;
    byId('next-page').disabled = index >= documentPdf.numPages;
    byId('zoom-level').textContent = zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%';
    byId('zoom-in').disabled = zoom >= 2;
    byId('zoom-out').disabled = zoom <= 0.6;
    try {
      const pdfPage = await documentPdf.getPage(index);
      if (current !== renderNumber) return;
      const viewport = pdfPage.getViewport({ scale: 1 });
      const availableWidth = Math.max(240, stage.clientWidth - 48);
      const availableHeight = Math.max(510, stage.clientHeight - 72);
      const fitted = Math.min(availableWidth, availableHeight * viewport.width / viewport.height, 850);
      const displayWidth = fitted * zoom;
      const { renderPage } = await import('./pdf-preview.js');
      await renderPage(documentPdf, index, canvas, displayWidth);
      if (current !== renderNumber) return;
      paper.style.width = displayWidth + 'px';
      paper.style.height = displayWidth * viewport.height / viewport.width + 'px';
      byId('canvas-holder').replaceChildren(canvas);
      paper.hidden = false;
      status(byId('preview-status'), '');
      drawRegions();
    } catch {
      if (current === renderNumber) status(byId('preview-status'), 'This page could not be displayed.', true);
    }
  }

  async function load(newBytes, name, templateFields = []) {
    const { openPdf } = await import('./pdf-preview.js');
    const next = await openPdf(newBytes);
    ++renderNumber;
    if (preview) await preview.destroy();
    if (original) await original.destroy();
    original = next;
    preview = null;
    output = newBytes;
    bytes = newBytes;
    filename = name;
    presets = templateFields.map(field => ({ ...field, fixed: true }));
    edits = [];
    history = [];
    page = 1;
    zoom = 1;
    byId('filename').textContent = filename;
    byId('filename').title = filename;
    byId('file-card').hidden = false;
    byId('empty-stage').hidden = true;
    byId('page-controls').hidden = false;
    byId('edit-controls').hidden = false;
    byId('file-meta').textContent = next.numPages + (next.numPages === 1 ? ' page' : ' pages');
    select(presets.find(field => field.id === 'event') || null, 'text');
    await draw();
  }

  async function refresh(nextEdits) {
    let nextBytes = bytes;
    let nextPreview = null;
    if (nextEdits.length) {
      const { exportPdf, makeSample } = await import('./pdf.js');
      const { openPdf } = await import('./pdf-preview.js');
      const qr = nextEdits.find(edit => edit.kind === 'qr');
      nextBytes = nextEdits.every(edit => edit.fixed)
        ? await makeSample(eventFields(nextEdits), qr?.value, qr?.published)
        : await exportPdf(bytes, original, nextEdits);
      nextPreview = await openPdf(nextBytes);
    }
    const previous = preview;
    preview = nextPreview;
    output = nextBytes;
    edits = nextEdits;
    await draw();
    if (previous) await previous.destroy();
  }

  async function work(action, alert = message) {
    if (busy) return;
    busy = true;
    tools();
    status(alert, '');
    try {
      await action();
    } catch (error) {
      status(alert, error.message || 'The action could not be completed.', true);
    } finally {
      busy = false;
      tools();
    }
  }

  byId('text-tool').addEventListener('click', () => select(
    currentFields().find(field => field.id === 'event' && field.page === page) || null, 'text'));
  byId('qr-tool').addEventListener('click', () => select(
    currentFields().findLast(field => field.kind === 'qr' && field.page === page) || null, 'qr'));
  byId('note-tool').addEventListener('click', () => select(null, 'note'));
  byId('color').addEventListener('input', event => { byId('color-name').textContent = event.target.value.toUpperCase(); });
  for (const id of ['open-file', 'choose-pdf']) byId(id).addEventListener('click', () => byId('file').click());
  byId('new-permit').addEventListener('click', () => work(async () => {
    const { makeSample, sampleName, sampleRegions } = await import('./pdf.js');
    await load(await makeSample(), sampleName, sampleRegions);
  }, byId('preview-status')));
  byId('file').addEventListener('change', event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    work(async () => {
      if (file.size > 32_000_000) throw new Error('Choose a PDF that is 32 MB or smaller.');
      await load(new Uint8Array(await file.arrayBuffer()), file.name);
    }, original ? message : byId('preview-status'));
  });
  byId('logout').addEventListener('click', async () => {
    try {
      const response = await fetch('/api/admin', { method: 'DELETE' });
      if (!response.ok) throw new Error();
      location.replace('/');
    } catch {
      status(message, 'Could not sign out. Try again.', true);
    }
  });

  function turn(offset) {
    page += offset;
    select(null);
    draw();
  }
  byId('prev-page').addEventListener('click', () => turn(-1));
  byId('next-page').addEventListener('click', () => turn(1));
  byId('zoom-out').addEventListener('click', () => { zoom = Math.max(0.6, zoom - 0.2); draw(); });
  byId('zoom-in').addEventListener('click', () => { zoom = Math.min(2, zoom + 0.2); draw(); });
  byId('fit').addEventListener('click', () => { zoom = 1; draw(); });
  const resize = new ResizeObserver(() => draw());
  resize.observe(stage);
  addEventListener('pagehide', () => resize.disconnect(), { once: true });

  let drag = null;
  function point(event) {
    const bounds = paper.getBoundingClientRect();
    const clamp = value => Math.min(1, Math.max(0, value));
    return { x: clamp((event.clientX - bounds.left) / bounds.width), y: clamp((event.clientY - bounds.top) / bounds.height) };
  }
  function boxFrom(first, second) {
    return {
      x: Math.min(first.x, second.x), y: Math.min(first.y, second.y),
      w: Math.abs(first.x - second.x), h: Math.abs(first.y - second.y),
    };
  }
  paper.addEventListener('pointerdown', event => {
    if (busy || event.button !== 0 || event.target.closest('button, input')) return;
    const outline = document.createElement('div');
    outline.className = 'drag-area';
    byId('regions').append(outline);
    drag = { point: point(event), outline };
    paper.setPointerCapture(event.pointerId);
  });
  paper.addEventListener('pointermove', event => {
    if (drag) shape(drag.outline, boxFrom(drag.point, point(event)));
  });
  paper.addEventListener('pointercancel', () => { drag?.outline.remove(); drag = null; });
  paper.addEventListener('pointerup', event => {
    if (!drag) return;
    const anchor = drag.point;
    let box = boxFrom(anchor, point(event));
    drag.outline.remove();
    drag = null;
    if (kind === 'note') {
      if (box.w * paper.clientWidth < 70 || box.h * paper.clientHeight < 40) {
        const w = .44;
        const h = .16;
        box = { x: Math.min(anchor.x, 1 - w), y: Math.min(anchor.y, 1 - h), w, h };
      }
    } else if (box.w * paper.clientWidth < 8 || box.h * paper.clientHeight < 8) return;
    select({ id: crypto.randomUUID(), page, kind, box, label: kind === 'note' ? 'Note' : 'Selected area' });
    replacement.focus();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const field = active;
    if (!field) return;
    work(async () => {
      const value = replacement.value.trim();
      if (!value && replacement.required) throw new Error('Enter the replacement before applying it.');
      const updated = { ...field, value, size: Number(byId('size').value), color: byId('color').value, published: false };
      const previous = edits;
      const next = edits.filter(edit => !edit.published);
      const index = next.findIndex(edit => edit.id === field.id);
      if (index < 0) next.push(updated);
      else next[index] = updated;
      await refresh(next);
      history.push(previous);
      if (page === updated.page) select(updated);
      status(message, 'Edit applied.');
    });
  });
  byId('undo').addEventListener('click', () => work(async () => {
    await refresh(history.at(-1));
    history.pop();
    select(currentFields().find(field => field.id === active?.id) || null);
    status(message, 'Last edit undone.');
  }));
  byId('remove-note').addEventListener('click', () => work(async () => {
    if (active?.kind !== 'note') return;
    const previous = edits;
    await refresh(edits.filter(edit => edit.id !== active.id));
    history.push(previous);
    select(null, 'note');
    status(message, 'Note removed.');
  }));

  byId('download').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([output], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.replace(/\.pdf$/i, '') + ' - edited.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  });

  function qrField() {
    return active?.kind === 'qr' ? active : currentFields().findLast(field => field.kind === 'qr');
  }

  function directEvent() {
    return presets.length > 0 && qrField()?.fixed && edits.every(edit => edit.fixed);
  }

  function eventFields(changes) {
    return Object.fromEntries(changes.filter(edit => edit.kind === 'text')
      .map(({ id, value, size, color }) => [id, { value, size, color }]));
  }

  byId('publish').addEventListener('click', () => {
    const bare = directEvent();
    if (bare && !eventFields(edits).event?.value) {
      const eventName = currentFields().find(field => field.id === 'event');
      select(eventName);
      editOnPage(eventName);
      status(message, 'Enter your event name, then publish the permit.', true);
      return;
    }
    byId('share-title').textContent = 'Publish PDF';
    byId('publish-form').hidden = false;
    byId('share-result').hidden = true;
    byId('publish-help').textContent = bare
      ? 'The QR code on the permit will open this PDF directly.'
      : 'Anyone with the link can open the PDF. Each page is labeled as a shared copy.';
    byId('share-qr-option').hidden = bare;
    byId('print-share-qr').checked = true;
    status(byId('share-status'), '');
    status(byId('copy-status'), '');
    dialog.showModal();
  });
  byId('close-share').addEventListener('click', () => { if (!busy) dialog.close(); });
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  byId('publish-form').addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const button = byId('create-link');
    button.disabled = true;
    work(async () => {
      const newId = [...crypto.getRandomValues(new Uint8Array(20))]
        .map(byte => byte.toString(16).padStart(2, '0')).join('');
      const bare = directEvent();
      let link = location.origin + (bare ? '/document/' : '/shared-pdf/') + newId;
      if (bare) {
        const response = await fetch('/api/permits?event=' + newId, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(eventFields(edits)),
        });
        if (!response.ok) throw new Error(await responseError(response, 'Publishing failed.'));
        ({ link } = await response.json());
      }
      const region = bare ? qrField() : null;
      const linkEdit = region ? { ...region, value: link, published: bare } : null;
      const previous = edits;
      const publishEdits = linkEdit ? [...edits.filter(edit => edit.id !== linkEdit.id), linkEdit] : edits;
      if (!bare) {
        if (output.byteLength > maxPublishBytes) throw new Error('Published PDFs must be 4 MB or smaller.');
        const includeQr = byId('print-share-qr').checked;
        const response = await fetch('/api/permits?upload=' + newId + (includeQr ? '&qr=1' : ''), {
          method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: output,
        });
        if (!response.ok) throw new Error(await responseError(response, 'Publishing failed.'));
        ({ link } = await response.json());
      }
      const { qrData } = await import('./pdf.js');
      const qr = await qrData(link);
      if (linkEdit) {
        try {
          await refresh(publishEdits);
          history.push(previous);
          if (active?.id === linkEdit.id) select(linkEdit);
        } catch {
          status(message, 'The permit published. Reopen its viewer to see the published QR code.');
        }
      }
      byId('share-title').textContent = 'PDF published';
      byId('share-url').value = link;
      byId('share-qr').src = qr;
      byId('download-qr').href = qr;
      byId('open-viewer').href = link;
      byId('publish-form').hidden = true;
      byId('share-result').hidden = false;
      byId('share-url').focus();
    }, byId('share-status')).finally(() => { button.disabled = false; });
  });
  byId('copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(byId('share-url').value);
      status(byId('copy-status'), 'Link copied.');
    } catch {
      byId('share-url').select();
      status(byId('copy-status'), 'Copy the selected link.');
    }
  });

  select(null);
}
