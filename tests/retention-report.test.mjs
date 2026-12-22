import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retentionReport } from '../scripts/retention-report.mjs';

test('retention report: counts returns on exactly day 1/7/30 and skips players too new to tell', () => {
  const rows = [
    { player: 'a', day: '2026-12-01' }, { player: 'a', day: '2026-12-02' }, { player: 'a', day: '2026-12-08' },
    { player: 'b', day: '2026-12-01' },
    { player: 'c', day: '2026-12-20' }, { player: 'c', day: '2026-12-21' },
    { player: 'd', day: '2026-12-22' },
  ];
  const r = retentionReport(rows, '2026-12-22');
  assert.equal(r.players, 4);
  assert.deepEqual(r.d1, { eligible: 3, returned: 2, rate: 66.7 }, 'd started today and is not counted');
  assert.deepEqual(r.d7, { eligible: 2, returned: 1, rate: 50 });
  assert.deepEqual(r.d30, { eligible: 0, returned: 0, rate: null });
  assert.deepEqual(r.daysPlayed, { '1일': 2, '2-6일': 2, '7-29일': 0, '30일+': 0 });
  assert.ok(!JSON.stringify(r).includes('"a"'), 'no player ids in the report');
});

test('retention report: weekly card collectors count each player with a new card in the last 7 days once', () => {
  const cards = [
    { player: 'a', day: '2026-12-22' }, { player: 'a', day: '2026-12-21' },
    { player: 'b', day: '2026-12-15' }, // 7 days ago: outside the week (12-16..12-22 is the week)
    { player: 'c', day: '2026-12-18' },
  ];
  assert.equal(retentionReport([], '2026-12-22', cards).weeklyCollectors, 2);
  assert.equal(retentionReport([], '2026-12-22').weeklyCollectors, 0);
});
