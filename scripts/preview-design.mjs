import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = new Map([
  ['/', 'design/review-20261102/index.html'],
  ['/review.css', 'design/review-20261102/review.css'],
  ['/review.js', 'design/review-20261102/review.js'],
  ['/tokens.css', 'design/system/tokens.css'],
  ['/island-walk.js', 'public/island-walk.js'],
]);
const ASSETS = new Set([
  'village.webp',
  'harbor.webp',
  'civic.webp',
  'science.webp',
  'female-base.webp',
  'female-ocean.webp',
  'star-badge.svg',
]);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

export function createDesignPreviewServer() {
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    );
    const port = server.address()?.port;
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) {
      res.writeHead(403).end();
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      res.writeHead(405).end();
      return;
    }
    let path;
    try {
      path = new URL(req.url, 'http://localhost').pathname;
      if (decodeURIComponent(path).includes('\0')) throw new URIError('NUL path');
    } catch {
      res.writeHead(400).end();
      return;
    }
    const name = path.startsWith('/assets/') ? path.slice(8) : null;
    const file = PAGES.get(path) ?? (ASSETS.has(name) ? 'public/assets/' + name : null);
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(resolve(ROOT, file));
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
      res.writeHead(500).end();
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createDesignPreviewServer();
  server.on('error', (error) => {
    console.error(error.code);
    process.exitCode = 1;
  });
  server.listen(4182, '127.0.0.1', () =>
    console.log('VEREUM design review: http://localhost:4182 (no API/database access)'),
  );
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
}
