import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireSupportedNode } from '../server/runtime.mjs';

test('보안 패치가 적용된 Node 24만 서버/검증 명령을 실행한다', () => {
  for (const v of ['24.16.0','24.22.0','22.22.0','25.0.0','24.x.1','24.22','24.22.2-beta']) assert.throws(()=>requireSupportedNode(v));
  for (const v of ['24.22.1','24.22.2','24.23.0']) assert.doesNotThrow(()=>requireSupportedNode(v));
  assert.doesNotThrow(()=>requireSupportedNode());
});
