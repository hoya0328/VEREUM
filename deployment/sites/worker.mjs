import { randomBytes } from 'node:crypto';
import { GameError } from '../../server/game.mjs';
import { parseRequestUrl } from '../../server/http-input.mjs';
import { allow, emailKey, findPlayer, playerIdFor, recoveryKey, tokenKey } from './directory.mjs';
import { allowedAssets, sourceCommit } from './build-info.mjs';

export { PlayerRecord } from './player-record.mjs';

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
const passwordPaths = new Set(['signup', 'login', 'reset', 'password', 'delete'].map((name) => '/api/account/' + name));
const switchPaths = new Set(['/api/account/login', '/api/account/reset']); // 다른 사람의 기록으로 옮겨 가는 요청

// value: 객체, 또는 저장소가 이미 만든 JSON 글자.
function json(status, value, extra = {}) {
  return new Response(typeof value === 'string' ? value : JSON.stringify(value), {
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
/** 이 요청을 처리할 저장소를 찾아 맡겨요. 아무것도 하지 않은 손님은 저장소를 만들지 않고 미리 보기만 해요. */
async function handleApi({ PLAYERS, DB }, { token, ...call }) {
  const player = (id) => PLAYERS.get(PLAYERS.idFromName(id));
  const preview = (guest, extra) =>
    PLAYERS.get(PLAYERS.idFromName('lobby-' + guest[0])).preview({ ...call, token: guest, playerId: playerIdFor(guest), ...extra });
  const post = call.method === 'POST';
  if (post && call.path === '/api/records/recover') {
    const playerId = await findPlayer(DB, recoveryKey(call.body.key));
    return playerId ? player(playerId).run({ ...call, playerId }) : preview('0');
  }
  const owner = token ? await findPlayer(DB, tokenKey(token)) : '';
  if (post && switchPaths.has(call.path)) {
    const visitor = owner
      ? await player(owner).visitor(owner, token)
      : owner === undefined && { id: playerIdFor(token), signedIn: false, cards: 0 };
    const key = emailKey(call.body.email);
    const playerId = visitor && key && (await findPlayer(DB, key));
    if (!visitor) return { missing: true };
    return playerId ? player(playerId).run({ ...call, token, playerId, visitor }) : preview(token, { visitor });
  }
  if (owner) {
    const result = await player(owner).run({ ...call, token, playerId: owner });
    if (!result.missing) return result;
  } else if (owner === undefined)
    return post ? player(playerIdFor(token)).run({ ...call, token, playerId: playerIdFor(token), create: true }) : preview(token);
  if (post || !bootstrap.has(call.path)) return { missing: true };
  const fresh = randomBytes(32).toString('hex');
  return { ...(await preview(fresh)), session: fresh };
}

export default {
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
      const limited = recovering
        ? !(await allow(env.DB, 'recover', 8, 60_000))
        : request.method === 'POST' && passwordPaths.has(url.pathname) && !(await allow(env.DB, 'account', 60, 60_000));
      if (limited)
        return json(
          429,
          {
            error: {
              code: recovering ? 'RECOVERY_LIMIT' : 'TOO_MANY_ATTEMPTS',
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
      const outcome = await handleApi(env, {
        token: /^[a-f0-9]{64}$/.test(suppliedCookie ?? '') ? suppliedCookie : null,
        method: request.method,
        path: url.pathname,
        body,
        scope: request.headers.get('x-vereum-record-scope'),
      });
      if (outcome.missing) throw new GameError('NOT_FOUND', '이 기록을 찾을 수 없어요.', 404);
      if (recovering && Date.now() - start < 150)
        await new Promise((resolve) => setTimeout(resolve, 150 - (Date.now() - start)));
      return json(outcome.status, outcome.value, {
        ...(outcome.session === undefined ? {} : { 'Set-Cookie': cookie(outcome.session, local) }),
        ...outcome.headers,
      });
    } catch (error) {
      const expected = error instanceof GameError;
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
