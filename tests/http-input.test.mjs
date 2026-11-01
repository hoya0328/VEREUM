import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { readJsonBody } from '../server/http-input.mjs';

function request(chunks, type = 'application/json; charset=utf-8') {
  return Object.assign(Readable.from(chunks), { headers: { 'content-type': type } });
}

test('JSON 요청의 UTF-8 글자가 네트워크 청크 경계에서 나뉘어도 보존한다', async () => {
  const expected = { note: '한글과 작은 모험 ✦' },
    bytes = Buffer.from(JSON.stringify(expected));
  assert.deepEqual(
    await readJsonBody(request([...bytes].map((byte) => Buffer.from([byte])))),
    expected,
  );
});

test('JSON 본문의 실제 바이트 상한·미디어 타입·객체 형식을 검증한다', async () => {
  await assert.rejects(readJsonBody(request([Buffer.from('{"note":"한글"}')]), 12), {
    code: 'TOO_LARGE',
    status: 413,
  });
  await assert.rejects(readJsonBody(request([Buffer.from('{}')], 'application/jsonp')), {
    code: 'CONTENT_TYPE',
    status: 415,
  });
  for (const body of ['null', '[]', '1', '{'])
    await assert.rejects(readJsonBody(request([Buffer.from(body)])), { code: 'INVALID_JSON' });
});
