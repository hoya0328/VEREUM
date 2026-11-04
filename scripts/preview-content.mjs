import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
const root = resolve('design/content-studio'),
  assets = resolve('public/assets/cards');
const allowed = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/studio.css', 'studio.css'],
  ['/studio.js', 'studio.js'],
  ['/catalog.js', 'catalog.js'],
  ['/sources.js', 'sources.js'],
]);
export function createContentPreview() {
  const server = http.createServer(async (req, res) => {
    try {
      const port = server.address()?.port;
      if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        res.end();
        return;
      }
      const path = new URL(req.url, 'http://localhost').pathname;
      let file, type;
      if (allowed.has(path)) {
        const name = allowed.get(path);
        file = resolve(root, name);
        type = name.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : name.endsWith('.css')
            ? 'text/css; charset=utf-8'
            : 'text/javascript; charset=utf-8';
      } else if (/^\/assets\/cards\/[a-z0-9-]+\.svg$/.test(path)) {
        file = resolve(assets, path.split('/').at(-1));
        if (!file.startsWith(assets + sep)) throw new Error('Path');
        type = 'image/svg+xml';
      } else {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve('scripts/preview-content.mjs'))
  createContentPreview().listen(4188, '127.0.0.1', () =>
    console.log('VEREUM 콘텐츠 제작실 http://localhost:4188/ · 실제 앱/DB와 분리'),
  );
