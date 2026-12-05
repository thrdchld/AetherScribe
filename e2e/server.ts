import { createServer } from 'vite';
import { startServer } from '../server';
import { loadRuntimeEnv } from '../src/server/runtimeConfig';

loadRuntimeEnv('development');
// Keep the test load isolated from the user's dev server and workspace edits.
async function main() {
  const vite = await createServer({
    cacheDir: 'node_modules/.vite-e2e',
    // Worker imports discovered after navigation can reload a cold test page.
    optimizeDeps: { include: ['@orama/orama', 'js-tiktoken', '@xenova/transformers'] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'spa',
  });
  try { await startServer({ middleware: vite.middlewares }); }
  catch (error) { await vite.close(); throw error; }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
