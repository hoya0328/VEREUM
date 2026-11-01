import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retryStatus, koreaDay } from '../public/experience-state.js';
import { shouldDrawDaily } from '../public/daily-draw.js';

test('오늘 카드 연출은 새 일일 배정에만 적용하고 열린 문제·힌트·결과 재생에는 적용하지 않는다', () => {
  const fresh = { daily: null, activeEncounter: null },
    result = { mode: 'daily', phase: 'question' };
  assert.equal(shouldDrawDaily(fresh, result), true);
  assert.equal(shouldDrawDaily(fresh, { ...result, mode: 'daily-recovery' }), true);
  for (const phase of ['hint', 'won', 'lost', 'revealed', 'abandoned'])
    assert.equal(shouldDrawDaily(fresh, { ...result, phase }), false);
  assert.equal(shouldDrawDaily({ ...fresh, daily: { id: 'fixed-card' } }, result), false);
  assert.equal(shouldDrawDaily({ ...fresh, activeEncounter: { id: 'open-card' } }, result), false);
  assert.equal(shouldDrawDaily(fresh, { ...result, mode: 'node' }), false);
});

test('재도전 안내는 대기 종료보다 라이프/열린 문제를 우선하며 정확한 준비 경계를 지킨다', () => {
  const now = Date.parse('2026-10-30T03:00:00Z');
  assert.equal(retryStatus({ retryAt: now + 1, now, lives: 2 }).disabled, true);
  assert.equal(retryStatus({ retryAt: now, now, lives: 2 }).disabled, false);
  for (const retryAt of [now - 600000, now, now + 600000]) {
    const empty = retryStatus({ retryAt, now, lives: 0 });
    assert.equal(empty.disabled, true);
    assert.match(empty.text, /내일/);
    assert.match(empty.label, /내일/);
  }
  const active = retryStatus({ retryAt: now - 1, now, lives: 2, active: true });
  assert.equal(active.disabled, true);
  assert.match(active.text, /열어둔/);
  assert.equal(koreaDay(Date.parse('2026-10-30T14:59:59Z')), '2026-10-30');
  assert.equal(koreaDay(Date.parse('2026-10-30T15:00:00Z')), '2026-10-31');
});
