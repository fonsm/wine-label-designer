// The label studio's review page: shows the open candidates with both previews, and records the
// owner's decisions (approve, revision, reject, with feedback) and the instructions for the next
// batch in design-studio/. Local only: the Vite dev server on 127.0.0.1, no other requests.
// See docs/specs/design-studio.md. Run: npm run studio:review (Ctrl+C to stop).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createReviewApi } from './studio-review-lib.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

const server = await createServer({
  server: { port: 5199, host: '127.0.0.1' },
  logLevel: 'warn',
  plugins: [
    {
      name: 'studio-review',
      configureServer(vite) {
        vite.middlewares.use(createReviewApi(root));
      },
    },
  ],
});
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === 'string') throw new Error('Vite server has no port');

const url = `http://127.0.0.1:${String(address.port)}/src/studio/review.html`;
console.log(`Label studio review: ${url}\nPress Ctrl+C to stop.`);
if (process.platform === 'darwin' && !process.env.NO_OPEN)
  spawn('open', [url], { stdio: 'ignore' });
