import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retryStatus, koreaDay } from '../public/experience-state.js';

test('재도전 안내는 대기 종료보다 라이프/열린 문제를 우선하며 정확한 준비 경계를 지킨다',()=>{
  const now=Date.parse('2026-10-30T03:00:00Z');
  assert.equal(retryStatus({retryAt:now+1,now,lives:2}).disabled,true);
  assert.equal(retryStatus({retryAt:now,now,lives:2}).disabled,false);
  for(const retryAt of [now-600000,now,now+600000]) {
    const empty=retryStatus({retryAt,now,lives:0});assert.equal(empty.disabled,true);assert.match(empty.text,/내일/);assert.match(empty.label,/내일/);
  }
  const active=retryStatus({retryAt:now-1,now,lives:2,active:true});assert.equal(active.disabled,true);assert.match(active.text,/열어둔/);
  assert.equal(koreaDay(Date.parse('2026-10-30T14:59:59Z')),'2026-10-30');
  assert.equal(koreaDay(Date.parse('2026-10-30T15:00:00Z')),'2026-10-31');
});
