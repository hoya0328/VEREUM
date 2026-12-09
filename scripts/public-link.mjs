// Temporary public link: Cloudflare quick tunnel + a separate pilot database.
// The address changes on every run and stops when this process stops.
import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = 4180;
const tunnel = spawn(
  resolve(root, '.runtime/cloudflared.exe'),
  ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`],
  { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
);
let started = false;
let log = '';
tunnel.stderr.on('data', async (chunk) => {
  if (started) return;
  log += chunk;
  const publicOrigin = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!publicOrigin) return;
  started = true;
  const { server } = await createApp({
    database: resolve(root, '.tmp/public-link/pilot.sqlite'), // never the personal .data DB
    publicOrigin,
  });
  server.listen(port, '127.0.0.1', () => console.log(`PUBLIC ${publicOrigin}\n종료: Ctrl+C`));
});
tunnel.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
tunnel.on('exit', (code) => {
  if (!started) console.error(log.slice(-2000));
  process.exit(code ?? 1);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => tunnel.kill());
