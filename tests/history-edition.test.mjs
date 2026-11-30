import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { ExplorationGame } from '../server/exploration.mjs';
import {
  defaultExplorationCatalog,
  reviewedExplorationCatalog,
} from '../server/exploration-catalog.mjs';
import { buildHistoryBank } from '../scripts/compile-history.mjs';
import { checkCatalogChoiceFairness } from '../scripts/catalog-choice-fairness.mjs';
import { readyForPublication } from '../server/content-policy.mjs';
import { islandLayout, walkPath } from '../public/island-walk.js';

test('조선18개는 정본에서재생성되며 같은난도보기·출처·고유번호와미출판경계를지킨다', async () => {
  const stored = JSON.parse(await readFile('content/reviewed/history.json', 'utf8'));
  assert.deepEqual(stored, await buildHistoryBank(new URL('../', import.meta.url)));
  assert.equal(checkCatalogChoiceFairness(stored.questions).nameQuestions, 18);
  assert.equal(new Set(stored.questions.map((q) => q.number)).size, 18);
  assert.deepEqual(
    stored.questions.map((q) => q.number),
    Array.from({ length: 18 }, (_, i) => 940 + i),
  );
  for (const q of stored.questions) {
    assert.equal(q.regionId, 'history');
    assert.equal(q.review.gradeCalibrated, false);
    assert.equal(readyForPublication(q), false);
    assert.equal(q.evidence[0].checkedAt, '2026-12-01');
    assert(
      ['encykorea.aks.ac.kr', 'contents.history.go.kr'].includes(
        new URL(q.evidence[0].url).hostname,
      ),
    );
    assert(!q.prompt.includes(q.title) && !q.hint.includes(q.title));
  }
  assert(reviewedExplorationCatalog.active.every((q) => defaultExplorationCatalog.byId.has(q.id)));
});

test('조선의 문제진입·보호힌트·카드당1손실·멱등보상과기존진행스냅샷을보존한다', (t) => {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-12-01T00:00:00+09:00'),
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('7'.repeat(64));
  game.setAvatar(owner, 'female', 'history');
  const old = game.openNode(owner, 'harbor', 'bronze', 0);
  const snapshot = game.encounter(owner, old.id).question_json;
  assert.equal(game.openNode(owner, 'history', 'gold', 4).id, old.id);
  assert.equal(game.encounter(owner, old.id).question_json, snapshot);
  game.answerEncounter(owner, old.id, 0, JSON.parse(snapshot).correct);
  game.acknowledgeEncounter(owner, old.id);
  const encounter = game.openNode(owner, 'history', 'bronze', 0);
  const question = JSON.parse(game.encounter(owner, encounter.id).question_json);
  assert.equal(question.regionId, 'history');
  const pending = JSON.stringify(game.explorationState(owner).activeEncounter);
  assert(!pending.includes(question.id));
  const hint = game.answerEncounter(owner, encounter.id, 0, (question.correct + 1) % 4);
  assert.equal(hint.phase, 'hint');
  assert.equal(game.lives(owner).available, 2);
  const result = game.answerEncounter(owner, encounter.id, 1, question.correct);
  assert.equal(result.phase, 'won');
  assert.equal(result.reward.points, 25);
  assert.equal(game.lives(owner).available, 2);
  const before = game.player(owner).points;
  game.answerEncounter(owner, encounter.id, 1, question.correct);
  assert.equal(game.player(owner).points, before);
  assert.equal(game.explorationState(owner).regions.find((r) => r.id === 'history').owned, 1);
  assert.throws(() => game.setAvatar(owner, 'male'), { code: 'AVATAR_LOCKED' });
});

test('18고유일러스트와한양지도는서로다른WebP이며각조선물음표로걷는경로가있다', async () => {
  const manifest = JSON.parse(await readFile('design/joseon-v014/ASSETS.json', 'utf8'));
  assert.equal(manifest.files.length, 19);
  const hashes = new Set();
  for (const asset of manifest.files) {
    const bytes = await readFile(asset.path);
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, asset.sha256);
    hashes.add(hash);
  }
  assert.equal(hashes.size, 19);
  const layout = islandLayout('history');
  for (let node = 0; node < 6; node++) assert(walkPath('history', 'spawn', node).points.length > 1);
  assert.equal(layout.nodes.length, 6);
});
