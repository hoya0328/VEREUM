import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContentDrafts, readyForPublication } from '../scripts/content-library.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { ExplorationGame } from '../server/exploration.mjs';
import { legacyExplorationCatalog } from '../server/exploration-catalog.mjs';
import { cardImage } from '../public/island-world.js';
import { createContentPreview } from '../scripts/preview-content.mjs';
import { request } from 'node:http';

test('900개의 초안은 등급별100개이며 기존 플레이어 출제 풀에 섞이지 않는다', async (t) => {
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  assert.equal(questions.length, 900);
  for (const region of ['harbor', 'civic', 'science'])
    for (const grade of ['bronze', 'silver', 'gold'])
      assert.equal(
        questions.filter((q) => q.regionId === region && q.difficulty === grade).length,
        100,
      );
  const game = new ExplorationGame(':memory:', undefined, undefined, legacyExplorationCatalog);
  t.after(() => game.close());
  const id = game.identify('9'.repeat(64));
  game.setAvatar(id, 'female', 'science');
  assert.equal(game.explorationState(id).collection.length, 27);
  assert.equal(explorationCards.length, 27);
  assert(questions.every((q) => !readyForPublication(q)));
  assert(questions.every((q) => !explorationCards.some((old) => old.id === q.id)));
});
test('출제 준비 판정에는 내용·보기·난도·생활가치 검수와 근거 문단이 모두 필요하다', () => {
  const approved = {
    published: true,
    review: {
      status: 'approved',
      factChecked: true,
      distractorsChecked: true,
      gradeCalibrated: true,
      learningUsefulnessChecked: true,
      reviewedBy: 'editor',
      reviewedAt: '2026-11-03',
    },
    evidence: [
      { url: 'https://example.org/source', locator: 'section 1', checkedAt: '2026-11-03' },
    ],
  };
  assert(readyForPublication(approved));
  for (const field of [
    'factChecked',
    'distractorsChecked',
    'gradeCalibrated',
    'learningUsefulnessChecked',
    'reviewedBy',
    'reviewedAt',
  ])
    assert(!readyForPublication({ ...approved, review: { ...approved.review, [field]: false } }));
  assert(!readyForPublication({ ...approved, evidence: [] }));
  assert(!readyForPublication({ ...approved, published: false }));
  assert(
    !readyForPublication({
      ...approved,
      evidence: [{ url: 'https://example.org/source', checkedAt: '2026-11-03' }],
    }),
  );
});
test('카드 그림 경로는 이전 ID와 새 고유 ID를 보존하며 외부 주소나 경로 이동을 허용하지 않는다', () => {
  assert.equal(cardImage({ id: 'exchange-bronze' }), '/assets/cards/exchange-bronze.svg');
  for (const id of ['../server', '<svg>', 'https://example.org/a', 'a/b', 'a?b'])
    assert.equal(cardImage({ id }), null);
});
test('콘텐츠 검토 서버는 정한 제작실과 SVG만 제공하고 개인 DB·환경·서버·API를 노출하지 않는다', async (t) => {
  const server = createContentPreview();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(
    () =>
      new Promise((r) => {
        server.close(r);
        server.closeAllConnections();
      }),
  );
  const base = `http://127.0.0.1:${server.address().port}`;
  const index = await fetch(base + '/');
  assert.equal(index.status, 200);
  assert.match(await index.text(), /900개/);
  assert.equal((await fetch(base + '/assets/cards/exchange-bronze.svg')).status, 200);
  for (const path of [
    '/api/export',
    '/.env',
    '/.data/aneun-island.sqlite',
    '/server/exploration-bank.mjs',
    '/content/generated/questions.json',
    '/%2e%2e/server.mjs',
  ])
    assert.equal((await fetch(base + path)).status, 404, path);
  assert.equal((await fetch(base + '/', { method: 'POST' })).status, 405);
  const invalidHostStatus = await new Promise((resolve, reject) => {
    const req = request(base + '/', { headers: { Host: 'invalid.example' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(invalidHostStatus, 403);
});
