import { byId, icon, status } from './ui.js';

const storageKey = 'permit-studio-stirling-url';
const localServer = 'http://127.0.0.1:5318/';

function serverUrl(value) {
  const url = new URL(value.trim());
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:'))
    || url.username || url.password || url.search || url.hash) {
    throw new Error('Enter the server’s HTTPS address without login details or a query string.');
  }
  return url.href;
}

export const stirlingLauncher = `
  <div class="stirling-controls">
    <a id="open-stirling" class="button quiet full" target="_blank" rel="noopener noreferrer" hidden>
      ${icon('external-link')} Open Stirling PDF
    </a>
    <button type="button" id="configure-stirling" class="button plain full">Change Stirling server</button>
  </div>`;

export const stirlingDialog = `
  <dialog id="stirling-dialog" aria-labelledby="stirling-title">
    <div class="dialog-heading">
      <span class="entry-mark">${icon('external-link')}</span>
      <button type="button" class="icon-button" id="close-stirling" aria-label="Close Stirling setup">${icon('x')}</button>
    </div>
    <h2 id="stirling-title">Stirling PDF server</h2>
    <form id="stirling-form">
      <label for="stirling-url">Server URL</label>
      <input type="url" id="stirling-url" placeholder="https://pdf.example.org" required>
      <p id="stirling-status" class="form-status" role="status" hidden></p>
      <button type="submit" class="button primary full">Save server URL</button>
    </form>
  </dialog>`;

export function setupStirling() {
  const dialog = byId('stirling-dialog');
  const input = byId('stirling-url');
  const launch = byId('open-stirling');
  const configure = byId('configure-stirling');
  const message = byId('stirling-status');
  let url = localServer;

  function sync() {
    launch.hidden = false;
    launch.href = url;
  }

  try {
    const storedUrl = localStorage.getItem(storageKey);
    if (storedUrl) url = serverUrl(storedUrl);
  } catch {
    // The editor remains usable when browser storage is unavailable.
  }
  sync();
  configure.addEventListener('click', () => {
    input.value = url;
    status(message, '');
    dialog.showModal();
  });
  byId('close-stirling').addEventListener('click', () => dialog.close());
  byId('stirling-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const nextUrl = serverUrl(input.value);
      try {
        localStorage.setItem(storageKey, nextUrl);
      } catch {
        // Keep the connection for this session if the browser blocks storage.
      }
      url = nextUrl;
      sync();
      dialog.close();
      launch.focus();
    } catch {
      status(message, 'Enter the server’s HTTPS address without login details or a query string.', true);
    }
  });
}
