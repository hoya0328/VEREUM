import { GameError } from './game.mjs';

export function parseRequestUrl(target, origin) {
  try {
    const url = new URL(target, origin);
    if (decodeURIComponent(url.pathname).includes('\0')) throw new URIError('NUL path');
    return url;
  } catch {
    throw new GameError('INVALID_URL', '주소 형식을 확인해주세요.', 400);
  }
}

export async function readJsonBody(request, maxBytes = 16384) {
  const mediaType = request.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json')
    throw new GameError('CONTENT_TYPE', 'JSON 요청만 지원해요.', 415);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new GameError('TOO_LARGE', '요청이 너무 커요.', 413);
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new GameError('INVALID_JSON', '요청을 읽을 수 없어요.');
  }
  if (!body || Array.isArray(body) || typeof body !== 'object')
    throw new GameError('INVALID_JSON', '요청 형식을 확인해주세요.');
  return body;
}
