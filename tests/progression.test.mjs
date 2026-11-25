import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFor, levelProgress } from '../server/progression.mjs';

test('성장 표시를 추가해도 기존 XP 레벨 곡선과 경계는 그대로 유지한다', () => {
  const original = (xp) => xp < 30 ? 1 : xp < 90 ? 2 : xp < 180 ? 3 : 4 + Math.floor((xp - 180) / 120);
  for (let xp = 0; xp <= 12000; xp++) {
    const g = levelProgress(xp);
    assert.equal(levelFor(xp), original(xp));
    assert.equal(g.level, original(xp));
    assert(g.earned >= 0 && g.earned < g.span && g.remaining > 0);
    assert.equal(g.earned + g.remaining, g.span);
    assert.equal(levelFor(xp + g.remaining), g.level + 1);
  }
  assert.deepEqual(levelProgress(30), { level: 2, earned: 0, span: 60, remaining: 60 });
  assert.deepEqual(levelProgress(179), { level: 3, earned: 89, span: 90, remaining: 1 });
});
