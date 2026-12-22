import { randomBytes } from 'node:crypto';
import { ExplorationGame } from '../../server/exploration.mjs';
import { GameError } from '../../server/game.mjs';
import { dispatchApi } from '../../server/api-routes.mjs';
import { parseRequestUrl } from '../../server/http-input.mjs';
import { recordScopeFor } from '../../server/record-scope.mjs';
import { withSnapshot, SnapshotError } from './snapshot-store.mjs';
import { allowedAssets, sourceCommit } from './build-info.mjs';
import { initializeSqlite } from './sqlite-adapter.mjs';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const disabledLegacy = new Set(['/api/sessions', '/api/discovery', '/api/reviews', '/api/retries']);
const bootstrap = new Set(['/api/state', '/api/explore/state', '/api/edition/home']);

function json(status, value, extra = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      ...securityHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });
}
function cookie(token, local) {
  return `aneun_guest=${token ?? ''}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${token ? 31536000 : 0}${local ? '' : '; Secure'}`;
}
async function readBody(request) {
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    throw new GameError('CONTENT_TYPE', 'JSON 요청만 지원해요.', 415);
  const reader = request.body?.getReader();
  if (!reader) throw new GameError('INVALID_JSON', '요청을 읽을 수 없어요.');
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16384) throw new GameError('TOO_LARGE', '요청이 너무 커요.', 413);
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buffer = new Uint8Array(length);
  let offset = 0;
  for (const part of chunks) {
    buffer.set(part, offset);
    offset += part.length;
  }
  let value;
  try {
    value = JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    throw new GameError('INVALID_JSON', '요청을 읽을 수 없어요.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new GameError('INVALID_JSON', '요청 형식을 확인해주세요.');
  return value;
}
async function allowRecovery(storage) {
  const bucket = Math.floor(Date.now() / 60000);
  const row = await storage
    .prepare(
      `INSERT INTO vereum_hosted_limits(bucket,attempts) VALUES(?,1)
    ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<8 RETURNING attempts`,
    )
    .bind(bucket)
    .first();
  await storage
    .prepare('DELETE FROM vereum_hosted_limits WHERE bucket<?')
    .bind(bucket - 5)
    .run();
  return Boolean(row);
}

export function createHostedWorker({
  createGame = (input) => new ExplorationGame(input ?? ':memory:'),
} = {}) {
  return {
    async fetch(request, env) {
      try {
        const url = parseRequestUrl(request.url);
        const local =
          env.VEREUM_LOCAL_PREVIEW === '1' && ['127.0.0.1', 'localhost'].includes(url.hostname);
        if (url.protocol !== 'https:' && !local)
          throw new GameError('HTTPS_REQUIRED', '안전한 주소로 접속해주세요.', 403);
        if (url.pathname === '/healthz' && ['GET', 'HEAD'].includes(request.method))
          return json(200, {
            service: 'VEREUM',
            version: '0.15.0',
            commit: sourceCommit,
            mode: 'owner-private-pilot',
          });
        if (!url.pathname.startsWith('/api/')) {
          if (!['GET', 'HEAD'].includes(request.method))
            return json(405, { error: { code: 'METHOD', message: '지원하지 않는 요청이에요.' } });
          // '/'는 index.html, 확장자 없는 주소(/edition)는 같은 이름의 .html로 열어요.
          let path = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
          if (!allowedAssets.has(path) && allowedAssets.has(path + '.html')) path += '.html';
          if (!allowedAssets.has(path) || !env.ASSETS?.fetch)
            throw new GameError('NOT_FOUND', '페이지를 찾을 수 없어요.', 404);
          const asset = await env.ASSETS.fetch(new Request(new URL(path + url.search, url), request));
          const headers = new Headers(asset.headers);
          for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
          headers.set('Cache-Control', 'no-cache');
          return new Response(request.method === 'HEAD' ? null : asset.body, {
            status: asset.status,
            headers,
          });
        }
        if (!['GET', 'POST'].includes(request.method))
          return json(
            405,
            { error: { code: 'METHOD', message: '지원하지 않는 요청이에요.' } },
            { Allow: 'GET, POST' },
          );
        const suppliedOrigin = request.headers.get('origin'),
          site = request.headers.get('sec-fetch-site');
        if (
          ((request.method === 'POST' || suppliedOrigin !== null) &&
            suppliedOrigin !== url.origin) ||
          (site !== null && !['same-origin', 'none'].includes(site))
        )
          throw new GameError('INVALID_ORIGIN', '앱 화면에서 다시 시도해주세요.', 403);
        const body = request.method === 'POST' ? await readBody(request) : {};
        if (request.method === 'POST' && disabledLegacy.has(url.pathname))
          throw new GameError(
            'LEGACY_CREATION_DISABLED',
            '이전 방식의 새 탐험은 종료했어요. 섬의 물음표에서 새 발견을 만나주세요.',
            410,
          );
        const recovering = request.method === 'POST' && url.pathname === '/api/records/recover';
        if (recovering && !(await allowRecovery(env.DB)))
          return json(
            429,
            {
              error: {
                code: 'RECOVERY_LIMIT',
                message: '시도가 많아요. 1분 뒤 다시 확인해주세요.',
              },
            },
            { 'Retry-After': '60' },
          );
        const start = Date.now();
        const suppliedCookie = request.headers
          .get('cookie')
          ?.split(';')
          .map((value) => value.trim())
          .find((value) => value.startsWith('aneun_guest='))
          ?.slice(12);
        const candidate = /^[a-f0-9]{64}$/.test(suppliedCookie ?? '') ? suppliedCookie : null;
        const newToken = randomBytes(32).toString('hex');
        await initializeSqlite();
        const outcome = await withSnapshot(env.DB, createGame, (game) => {
          try {
            if (recovering) {
              const recovered = game.recoverRecordKey(body);
              return {
                status: 200,
                value: { recovered: true },
                headers: { 'Set-Cookie': cookie(recovered.token, local) },
              };
            }
            let id = candidate ? game.identify(candidate, { create: false }) : null;
            const headers = {};
            if (!id && request.method === 'GET' && bootstrap.has(url.pathname)) {
              id = game.identify(newToken);
              headers['Set-Cookie'] = cookie(newToken, local);
            }
            if (!id) throw new GameError('NOT_FOUND', '이 기록을 찾을 수 없어요.', 404);
            const expectedScope = request.headers.get('x-vereum-record-scope');
            if (
              request.method === 'POST' &&
              expectedScope !== null &&
              expectedScope !== recordScopeFor(id)
            )
              throw new GameError(
                'RECORD_CHANGED',
                '연결된 기록이 바뀌었어요. 새로 확인한 뒤 저장해주세요.',
                409,
              );
            const result = dispatchApi({
              game,
              id,
              token: candidate,
              method: request.method,
              path: url.pathname,
              body,
            });
            if (result.session !== undefined) headers['Set-Cookie'] = cookie(result.session, local);
            return { status: 200, value: result.value, headers: { ...headers, ...result.headers } };
          } catch (error) {
            if (!(error instanceof GameError)) throw error;
            return {
              status: error.status,
              value: { error: { code: error.code, message: error.message } },
              headers: {},
            };
          }
        });
        if (recovering && Date.now() - start < 150)
          await new Promise((resolve) => setTimeout(resolve, 150 - (Date.now() - start)));
        return json(outcome.status, outcome.value, outcome.headers);
      } catch (error) {
        const expected = error instanceof GameError || error instanceof SnapshotError;
        // No cookie, query, key, note, answer or payload is written to logs.
        if (!expected) console.error('VEREUM hosted request failed');
        return json(expected ? error.status : 500, {
          error: {
            code: expected ? error.code : 'INTERNAL',
            message: expected
              ? error.message
              : '저장 중 문제가 생겼어요. 잠시 뒤 다시 시도해주세요.',
          },
        });
      }
    },
  };
}
export default createHostedWorker();
