import { randomUUID } from 'node:crypto';
import { cp, link, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { defineConfig, loadEnv } from 'vite';
import { appHandlers } from './server/handlers.js';

export default defineConfig(({ mode }) => {
  const { PERMIT_ADMIN_PASSWORD: password } = loadEnv(mode, process.cwd(), 'PERMIT_');
  const handlers = appHandlers({
    getPassword: () => password,
    secure: false,
    storage: {
      async read(path) {
        try {
          return await readFile(resolve('.local-storage', path));
        } catch (error) {
          if (error.code === 'ENOENT') return null;
          throw error;
        }
      },
      async write(path, bytes) {
        const target = resolve('.local-storage', path);
        const staging = target + '.' + randomUUID();
        await mkdir(dirname(target), { recursive: true });
        await writeFile(staging, bytes, { flag: 'wx' });
        try {
          await link(staging, target);
        } finally {
          await unlink(staging);
        }
      },
    },
  });

  return {
    server: { host: 'localhost', port: 5173 },
    plugins: [{
      name: 'permit-local-api',
      configureServer(server) {
        const routes = new Map([['/api/admin', handlers.admin], ['/api/permits', handlers.permits]]);
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url, 'http://' + req.headers.host);
          const documentRoute = url.pathname.match(/^\/(document|shared-pdf)\/([^/]+)$/);
          if (documentRoute) {
            url.pathname = '/api/permits';
            url.searchParams.set(documentRoute[1] === 'document' ? 'event' : 'upload', documentRoute[2]);
          }
          const handler = routes.get(url.pathname);
          if (!handler) return next();
          const options = { method: req.method, headers: new Headers(req.headers) };
          if (!['GET', 'HEAD'].includes(req.method)) {
            options.body = Readable.toWeb(req);
            options.duplex = 'half';
          }
          try {
            const result = await handler(new Request(url, options));
            res.writeHead(result.status, Object.fromEntries(result.headers));
            if (result.body) Readable.fromWeb(result.body).pipe(res);
            else res.end();
          } catch (error) {
            next(error);
          }
        });
      },
    }, {
      name: 'pdf-renderer-data',
      apply: 'build',
      async writeBundle({ dir }) {
        for (const name of ['cmaps', 'iccs', 'standard_fonts', 'wasm', 'LICENSE']) {
          await cp(resolve('node_modules/pdfjs-dist', name), resolve(dir, 'pdf-data', name), { recursive: true });
        }
      },
    }],
  };
});
