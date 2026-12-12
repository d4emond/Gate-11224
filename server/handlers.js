import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { maxPublishBytes, permitIdPattern } from '../shared/limits.js';

const sessionAge = 12 * 60 * 60;
const privateHeaders = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { ...privateHeaders, ...headers } });
}

function equal(first, second) {
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(first), digest(second));
}

function passwordIssue(password) {
  if (!password) return 'The admin passphrase is missing from this deployment. Set PERMIT_ADMIN_PASSWORD in Vercel and redeploy.';
  if (password.length < 16 || password.length > 256) {
    return 'The saved admin passphrase must be 16–256 characters. Update PERMIT_ADMIN_PASSWORD in Vercel and redeploy.';
  }
  return null;
}

export function appHandlers({ storage, getPassword, secure = true }) {
  const cookieName = secure ? '__Host-permit_admin' : 'permit_admin_dev';
  const cookie = (value, age) => cookieName + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age
    + (secure ? '; Secure' : '');
  const sign = (payload, password) => createHmac('sha256', password).update('permit-studio-session:' + payload).digest('base64url');

  function signedIn(request, password) {
    const entry = (request.headers.get('cookie') || '').split(';')
      .map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
    const [expires, nonce, signature, extra] = (entry?.slice(cookieName.length + 1) || '').split('.');
    if (!/^\d{10}$/.test(expires) || !/^[a-f0-9]{32}$/.test(nonce) || !signature || extra !== undefined) return false;
    return Number(expires) > Date.now() / 1000 && equal(sign(expires + '.' + nonce, password), signature);
  }

  async function admin(request) {
    if (request.method === 'DELETE') return json({}, 200, { 'Set-Cookie': cookie('', 0) });
    const password = getPassword();
    const issue = passwordIssue(password);
    if (issue) return json({ error: issue }, 503);
    if (request.method === 'GET') return json({ signedIn: signedIn(request, password) });
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST, DELETE' });
    if (request.headers.get('content-type') !== 'application/json') return json({ error: 'Send a JSON request.' }, 415);

    const body = await request.json().catch(() => null);
    const candidate = body?.password;
    if (typeof candidate !== 'string' || candidate.length > 256 || !equal(password, candidate)) {
      return json({ error: 'That passphrase is incorrect.' }, 401);
    }
    const payload = Math.floor(Date.now() / 1000 + sessionAge) + '.' + randomBytes(16).toString('hex');
    return json({ signedIn: true }, 200, { 'Set-Cookie': cookie(payload + '.' + sign(payload, password), sessionAge) });
  }

  async function permits(request) {
    const url = new URL(request.url);
    const type = url.searchParams.has('event') ? 'event' : url.searchParams.has('upload') ? 'upload' : 'id';
    const id = url.searchParams.get(type) || '';
    if (!permitIdPattern.test(id)) return json({ error: 'Permit link could not be found.' }, 404);
    const directory = { event: 'event-permits', upload: 'shared-pdfs', id: 'permits' }[type];
    const path = directory + '/' + id + '.pdf';
    const inline = type !== 'id';
    const filename = type === 'event' ? 'event-admin-permit.pdf' : 'shared-document.pdf';

    if (request.method === 'GET') {
      try {
        const file = await storage.read(path);
        if (!file) return json({ error: 'Permit link could not be found.' }, 404);
        return new Response(file, { headers: {
          ...privateHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="' + filename + '"',
          'X-Content-Type-Options': 'nosniff',
          ...(inline ? {} : { 'Content-Security-Policy': 'sandbox' }),
        } });
      } catch {
        return json({ error: 'Permit storage is currently unavailable.' }, 503);
      }
    }

    if (request.method !== 'PUT') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, PUT' });
    const password = getPassword();
    const issue = passwordIssue(password);
    if (issue) return json({ error: issue }, 503);
    if (!signedIn(request, password)) return json({ error: 'Sign in again before publishing.' }, 401);
    if (type === 'event') return publishEvent(request, storage, path, url.origin + '/document/' + id);
    if (request.headers.get('content-type') !== 'application/pdf') {
      return json({ error: 'Upload a PDF.' }, 415);
    }
    if (Number(request.headers.get('content-length')) > maxPublishBytes) {
      return json({ error: 'Published PDFs must be 4 MB or smaller.' }, 413);
    }
    let bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > maxPublishBytes) return json({ error: 'Published PDFs must be 4 MB or smaller.' }, 413);
    if (!Buffer.from(bytes.subarray(0, 1024)).includes('%PDF-')) {
      return json({ error: 'The upload does not contain a PDF header.' }, 400);
    }
    const uploadLink = type === 'upload' ? url.origin + '/shared-pdf/' + id : null;
    if (uploadLink) {
      try {
        const { makeSharedPdf } = await import('./shared-pdf.js');
        bytes = await makeSharedPdf(bytes, url.searchParams.get('qr') === '1' ? uploadLink : null);
      } catch {
        return json({ error: 'Choose an unlocked PDF with readable pages.' }, 422);
      }
      if (bytes.byteLength > maxPublishBytes) {
        return json({ error: 'The prepared PDF exceeds 4 MB. Use a smaller source PDF.' }, 413);
      }
    }
    try {
      await storage.write(path, bytes);
      return json(uploadLink ? { id, link: uploadLink } : { id }, 201);
    } catch (error) {
      if (error.code === 'EEXIST' || error.name === 'BlobPreconditionFailedError') {
        return json({ error: 'The link already exists. Please try again.' }, 409);
      }
      return json({ error: 'Publishing is unavailable. Check the project’s Blob storage settings.' }, 503);
    }
  }

  return { admin, permits };
}

async function publishEvent(request, storage, path, link) {
  if (request.headers.get('content-type') !== 'application/json') return json({ error: 'Send the event fields as JSON.' }, 415);
  const input = await request.text();
  if (input.length > 12_000) return json({ error: 'The event fields are too large.' }, 413);
  let fields;
  try {
    fields = JSON.parse(input);
  } catch {
    return json({ error: 'The event fields are invalid.' }, 400);
  }
  const { renderEventFile, InvalidEventFields } = await import('./event-pdf.js');
  try {
    const bytes = await renderEventFile(fields, link);
    await storage.write(path, bytes);
    return json({ link }, 201);
  } catch (error) {
    if (error instanceof InvalidEventFields) return json({ error: error.message }, 422);
    if (error.code === 'EEXIST' || error.name === 'BlobPreconditionFailedError') {
      return json({ error: 'The link already exists. Please try again.' }, 409);
    }
    return json({ error: 'The event PDF could not be published.' }, 503);
  }
}
