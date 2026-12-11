import { get, put } from '@vercel/blob';
import { appHandlers } from './handlers.js';

export const handlers = appHandlers({
  getPassword: () => process.env.PERMIT_ADMIN_PASSWORD,
  storage: {
    async read(path) {
      const file = await get(path, { access: 'private' });
      return file?.statusCode === 200 ? file.stream : null;
    },
    async write(path, bytes) {
      await put(path, Buffer.from(bytes), {
        access: 'private',
        contentType: 'application/pdf',
        allowOverwrite: false,
        addRandomSuffix: false,
        cacheControlMaxAge: 60,
      });
    },
  },
});
