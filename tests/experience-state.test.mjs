import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retryStatus, koreaDay, islandProgress, encounterRevision } from '../public/experience-state.js';
import { shouldDrawDaily } from '../public/daily-draw.js';

test('수동 조작 없는 복귀는 서버 시각만 달라지면 같은 문제로 판단하고 실제 답변 변경은 반영한다', () => {
  const e = { id: 'owned-encounter', phase: 'hint', answers: [1], serverTime: 1000 };
  assert.equal(encounterRevision(e), encounterRevision({ ...e, serverTime: 2000 }));
  assert.notEqual(encounterRevision(e), encounterRevision({ ...e, phase: 'won', answers: [1, 2] }));
  assert.equal(encounterRevision(null), null);
});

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

const region = (id, owned, fresh, total = 9) => ({ id, owned, total, grades: [{ fresh }] });

test('섬의 새 문제 소진·일부 수집·빈 세트는 전체 카드 수집 완료와 다르다', () => {
  for (const candidate of [region('a', 0, 0), region('a', 8, 0), region('a', 0, 0, 0)]) {
    assert.equal(islandProgress(candidate, [candidate]).complete, false);
    assert.equal(islandProgress(candidate, [candidate]).allComplete, false);
  }
  const complete = region('a', 9, 0);
  assert.equal(islandProgress(complete, [complete, region('b', 0, 9)]).complete, true);
  assert.equal(islandProgress(complete, [complete, region('b', 0, 9)]).allComplete, false);
  assert.equal(islandProgress(complete, [complete, region('b', 9, 0)]).allComplete, true);
});

test('다음 섬은 새 발견이 남은 곳을 우선하고 전부 모으면 도감으로 끝난다', () => {
  const current = region('a', 9, 0),
    recovery = region('b', 0, 0),
    fresh = region('c', 8, 1);
  assert.equal(islandProgress(current, [current, recovery, fresh]).nextRegion, fresh);
  assert.equal(islandProgress(current, [current, recovery]).nextRegion, recovery);
  assert.equal(islandProgress(current, [current, region('b', 9, 0)]).nextRegion, null);
});
