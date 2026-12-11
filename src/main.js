import './style.css';
import { brand, byId, icon, responseError, status } from './ui.js';
import { permitIdPattern } from '../shared/limits.js';

const root = byId('app');

function signIn(message = '') {
  root.innerHTML = '<header class="topbar">' + brand + '</header>'
    + '<main class="entry"><section class="auth-card" aria-labelledby="sign-in-title">'
    + '<div class="entry-mark">' + icon('lock-keyhole') + '</div>'
    + '<h1 id="sign-in-title">Admin sign-in</h1><p>Enter your passphrase to edit and publish event permits.</p>'
    + '<form id="sign-in"><label for="password">Admin passphrase</label>'
    + '<input type="password" id="password" autocomplete="current-password" maxlength="256" required>'
    + '<p id="sign-in-status" class="form-status" role="alert" hidden></p>'
    + '<button class="button primary" type="submit">Sign in</button></form></section></main>';
  const form = byId('sign-in');
  const button = form.querySelector('button');
  status(byId('sign-in-status'), message, true);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    status(byId('sign-in-status'), '');
    try {
      const response = await fetch('/api/admin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: byId('password').value }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not sign in.'));
      await openEditor();
    } catch (error) {
      status(byId('sign-in-status'), error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

async function openEditor() {
  const { startEditor } = await import('./editor.js');
  await startEditor(root);
}

async function start() {
  if (location.pathname.startsWith('/p/')) {
    const { startViewer } = await import('./viewer.js');
    const id = location.pathname.split('/')[2];
    await startViewer(root, permitIdPattern.test(id) ? id : null);
    return;
  }
  root.innerHTML = '<header class="topbar">' + brand + '</header><main class="entry"><p role="status">Loading…</p></main>';
  try {
    const response = await fetch('/api/admin');
    if (!response.ok) throw new Error(await responseError(response, 'Admin sign-in is unavailable.'));
    const session = await response.json();
    if (session.signedIn) await openEditor();
    else signIn();
  } catch (error) {
    signIn(error.message);
  }
}

start();
