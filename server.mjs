import http from 'node:http';
import { readFile, mkdir, realpath } from 'node:fs/promises';
import { basename, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { GameError } from './server/game.mjs';
import { ExplorationGame } from './server/exploration.mjs';
import { requireSupportedNode } from './server/runtime.mjs';
import { parseRequestUrl, readJsonBody } from './server/http-input.mjs';
import { recoveryLimiter } from './server/record-recovery.mjs';
import { dispatchApi } from './server/api-routes.mjs';
import { recordScopeFor } from './server/record-scope.mjs';

requireSupportedNode();

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = resolve(ROOT, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

export async function createApp({
  database = resolve(ROOT, '.data/aneun-island.sqlite'),
  now,
  logger = console,
  explorationCatalog,
  publicDirectory = PUBLIC,
  publicOrigin, // temporary HTTPS tunnel; see scripts/public-link.mjs
} = {}) {
  const publicHost = publicOrigin && new URL(publicOrigin).host;
  const publicRoot = resolve(await realpath(dirname(publicDirectory)), basename(publicDirectory));
  if ((await realpath(publicDirectory)) !== publicRoot)
    throw new Error('The public directory must not redirect to another location');
  if (database !== ':memory:') await mkdir(dirname(database), { recursive: true });
  const game = new ExplorationGame(database, now, undefined, explorationCatalog);
  const allowRecovery = recoveryLimiter(now);
  const setGuestCookie = (res, token) =>
    res.setHeader(
      'Set-Cookie',
      `aneun_guest=${token ?? ''}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${token ? 31536000 : 0}${publicOrigin ? '; Secure' : ''}`,
    );
  const server = http.createServer(async (req, res) => {
    const send = (status, value) => {
      const json = Buffer.from(JSON.stringify(value));
      const gzipAccepted = (req.headers['accept-encoding'] ?? '').split(',').some((value) => {
        const [encoding, quality = 'q=1'] = value
          .trim()
          .toLowerCase()
          .split(/\s*;\s*/);
        const weight = /^q=(0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$/.exec(quality)?.[1];
        return encoding === 'gzip' && Number(weight) > 0;
      });
      const compress = json.length >= 1024 && gzipAccepted && !req.url.startsWith('/api/records/');
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        Vary: 'Accept-Encoding',
        ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
      });
      res.end(compress ? gzipSync(json) : json);
    };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    try {
      const port = server.address()?.port;
      const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
      const viaTunnel = publicHost !== undefined && req.headers.host === publicHost;
      if (!viaTunnel && !hosts.includes(req.headers.host))
        throw new GameError('INVALID_HOST', '로컬 주소로 접속해주세요.', 403);
      const origin = viaTunnel ? publicOrigin : `http://${req.headers.host}`;
      const url = parseRequestUrl(req.url, origin);
      if (url.pathname.startsWith('/api/')) {
        if (!['GET', 'POST'].includes(req.method)) {
          res.setHeader('Allow', 'GET, POST');
          return send(405, { error: { code: 'METHOD', message: '지원하지 않는 요청이에요.' } });
        }
        const suppliedOrigin = req.headers.origin;
        const site = req.headers['sec-fetch-site'];
        if (
          ((req.method === 'POST' || suppliedOrigin !== undefined) && suppliedOrigin !== origin) ||
          (site !== undefined && !['same-origin', 'none'].includes(site))
        )
          throw new GameError('INVALID_ORIGIN', '앱 화면에서 다시 시도해주세요.', 403);
        const body = req.method === 'POST' ? await readJsonBody(req) : {};
        if (req.method === 'POST' && url.pathname === '/api/records/recover') {
          if (!allowRecovery(req.socket.remoteAddress)) {
            res.setHeader('Retry-After', '60');
            throw new GameError('RECOVERY_LIMIT', '시도가 많아요. 1분 뒤 다시 확인해주세요.', 429);
          }
          const started = Date.now();
          let recovered;
          try {
            recovered = game.recoverRecordKey(body);
          } finally {
            // A failed lookup should not expose whether a matching account exists.
            await new Promise((resolve) =>
              setTimeout(resolve, Math.max(0, 150 - (Date.now() - started))),
            );
          }
          setGuestCookie(res, recovered.token);
          return send(200, { recovered: true });
        }
        // Keep existing records and in-flight legacy sessions readable/finishable,
        // but never create a second learning economy outside exploration lives.
        if (
          req.method === 'POST' &&
          ['/api/sessions', '/api/discovery', '/api/reviews', '/api/retries'].includes(url.pathname)
        ) {
          throw new GameError(
            'LEGACY_CREATION_DISABLED',
            '이전 방식의 새 탐험은 종료했어요. 항해 지도의 물음표에서 새 발견을 만나주세요.',
            410,
          );
        }
        const cookie = req.headers.cookie
          ?.split(';')
          .map((s) => s.trim())
          .find((s) => s.startsWith('aneun_guest='))
          ?.slice(12);
        const path = url.pathname;
        const bootstrap =
          req.method === 'GET' && ['/api/state', '/api/explore/state', '/api/edition/home'].includes(path);
        let id =
          cookie && /^[a-f0-9]{64}$/.test(cookie) ? game.identify(cookie, { create: false }) : null;
        if (!id && bootstrap) {
          const token = randomBytes(32).toString('hex');
          id = game.identify(token);
          setGuestCookie(res, token);
        }
        if (!id) throw new GameError('NOT_FOUND', '이 기록을 찾을 수 없어요.', 404);
        const expectedScope = req.headers['x-vereum-record-scope'];
        if (
          req.method === 'POST' &&
          expectedScope !== undefined &&
          expectedScope !== recordScopeFor(id)
        )
          throw new GameError(
            'RECORD_CHANGED',
            '연결된 기록이 바뀌었어요. 새로 확인한 뒤 저장해주세요.',
            409,
          );
        const { value, headers = {}, session } = dispatchApi({
          game,
          id,
          token: cookie,
          method: req.method,
          path,
          body,
        });
        if (session !== undefined) setGuestCookie(res, session);
        for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
        return send(200, value);
      }
      if (!['GET', 'HEAD'].includes(req.method))
        return send(405, { error: { message: '지원하지 않는 요청이에요.' } });
      const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const target = resolve(publicRoot, `.${relative}`);
      if (!target.startsWith(publicRoot + sep) || !MIME[extname(target)] || relative.includes('\\'))
        return send(404, { error: { message: '페이지를 찾을 수 없어요.' } });
      let data;
      try {
        const resolved = await realpath(target);
        if (!resolved.startsWith(publicRoot + sep))
          throw new GameError('NOT_FOUND', '페이지를 찾을 수 없어요.', 404);
        data = await readFile(resolved);
      } catch (error) {
        if (['ENOENT', 'EISDIR', 'ENOTDIR', 'ELOOP'].includes(error.code))
          throw new GameError('NOT_FOUND', '페이지를 찾을 수 없어요.', 404);
        throw error;
      }
      const etag = '"' + createHash('sha256').update(data).digest('base64url') + '"';
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'no-cache');
      const matches = req.headers['if-none-match']
        ?.split(',')
        .map((value) => value.trim().replace(/^W\//, ''));
      if (matches?.includes(etag) || matches?.includes('*')) {
        res.writeHead(304);
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': MIME[extname(target)] });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (error) {
      if (!(error instanceof GameError)) logger.error(error);
      if (!res.headersSent)
        send(error instanceof GameError ? error.status : 500, {
          error: {
            code: error.code ?? 'INTERNAL',
            message:
              error instanceof GameError
                ? error.message
                : '저장 중 문제가 생겼어요. 잠시 뒤 다시 시도해주세요.',
          },
        });
      else res.end();
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on('close', () => game.close());
  return { server, game };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  const { server } = await createApp({
    database: process.env.ANEUN_DB ? resolve(process.env.ANEUN_DB) : undefined,
  });
  server.on('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? `포트 ${port}가 사용 중입니다. PORT 환경변수로 다른 포트를 지정해주세요.`
        : error.message,
    );
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () =>
    console.log(`VEREUM · http://localhost:${port}\n이 창을 열어두세요. 종료: Ctrl+C`),
  );
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
}
