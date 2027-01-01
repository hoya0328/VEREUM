import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createApp } from '../server.mjs';
import { DAY } from '../server/content.mjs';
import { defaultExplorationCatalog, reviewedExplorationCatalog } from '../server/exploration-catalog.mjs';
import { EDITION_CATEGORIES, categoryOf } from '../server/edition-categories.mjs';
import { illustrateCard } from '../scripts/card-illustration.mjs';

test('모든 발견의 보기는 같은 섬과 난도의 실제 이름이며 처음 108개와 새 화면 분야마다 등급별 100개를 함께 제공한다', async () => {
  const catalog = defaultExplorationCatalog;
  const before = reviewedExplorationCatalog;
  const count = (id, grade) => catalog.active.filter((q) => categoryOf(q) === id && q.difficulty === grade).length;
  for (const { id } of EDITION_CATEGORIES)
    for (const grade of ['bronze', 'silver', 'gold']) assert.equal(count(id, grade), 100, `${id} ${grade}`);
  // 처음 108개는 숨긴 채로 남거나, 같은 id로 새 분야에 들어가요(2026-12-27).
  const first = ['discovery', 'history'].flatMap((name) => JSON.parse(readFileSync(`content/reviewed/${name}.json`, 'utf8')).questions);
  assert.equal(first.length, 108);
  assert(first.every((q) => catalog.activeIds.has(q.id)));
  assert(before.active.every((q) => catalog.byId.has(q.id)));
  for (const region of ['harbor', 'civic', 'science']) {
    for (const grade of ['bronze', 'silver', 'gold']) {
      const group = catalog.active.filter((q) => q.regionId === region && q.difficulty === grade);
      // 오답 보기는 같은 섬·등급의 실제 카드 이름이에요. 출제에서 뺀 생활경제 카드 이름(보증금 등)도 검수된 말이라 보기로 남겨요.
      const retired = catalog.archived.filter((q) => q.regionId === region && q.difficulty === grade);
      const titles = new Set([...group, ...retired].map((q) => q.title));
      // 숨긴 옛 문항은 보기로 쓴 카드가 새 분야로 옮겨 갈 수 있어 실제 카드 이름인지만 봐요(2026-12-27).
      const allTitles = new Set([...catalog.active, ...catalog.archived].map((q) => q.title));
      for (const q of group) {
        assert(q.choices.every((choice) => (categoryOf(q) ? titles : allTitles).has(choice)), q.title);
        assert.equal(q.choices[q.correct], q.title);
        if (region === 'science')
          assert(['우주·별', '항공'].includes(q.discoveryTheme) &&
            ['하늘과 우주', '우주 뉴스 이어 읽기', '우주 사진을 읽는 법', '항공'].includes(q.topic));
        if (!before.byId.has(q.id))
          assert.equal(await readFile(`public/assets/cards/${q.id}.svg`, 'utf8'), illustrateCard(q));
      }
      if (region === 'science') assert.equal(group.filter((q) => q.discoveryTheme === '항공').length, 4);
    }
  }
});

test('기존 생활과학 도전은 이어 풀 수 있고 새 별빛 물음표와 일일 배정에는 등장하지 않는다', async (t) => {
  let now = Date.parse('2026-11-06T03:00:00Z');
  const { server, game } = await createApp({ database: ':memory:', now: () => now });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const stateResponse = await fetch(origin + '/api/explore/state');
  const cookie = stateResponse.headers.get('set-cookie').split(';')[0];
  await stateResponse.arrayBuffer();
  const post = async (route, body) => {
    const res = await fetch(origin + route, {
      method: 'POST', headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 200, route);
    return res.json();
  };
  await post('/api/avatar', { variant: 'female', regionId: 'science' });
  const id = game.identify(cookie.split('=')[1], { create: false });
  const previous = reviewedExplorationCatalog.active.find((q) => q.title === '냉장고 교차오염');
  const old = game.makeEncounter(id, previous, 'node');
  const snapshot = game.encounter(id, old.id).question_json;
  assert.equal(old.archived, true);
  const retained = await post('/api/explore/nodes', { regionId: 'science', difficulty: 'gold', nodeId: 4 });
  assert.equal(retained.id, old.id);
  assert.deepEqual(retained.choices, old.choices);
  await post(`/api/explore/encounters/${old.id}/answer`, { sequence: 0, choice: JSON.parse(snapshot).correct });
  assert.equal(game.explorationState(id).archiveCards[0].id, previous.id);
  assert.equal(game.explorationState(id).regions.find((r) => r.id === 'science').owned, 0);
  const encounter = await post('/api/explore/nodes', { regionId: 'science', difficulty: 'gold', nodeId: 4 });
  assert.equal(encounter.archived, undefined);
  assert.equal(encounter.correct, undefined);
  assert.notEqual(encounter.prompt, old.prompt);
  assert.equal(JSON.parse(game.encounter(id, encounter.id).question_json).regionId, 'science');
  for (const [route, expected] of [
    ['/content/reviewed/discovery.json', 404],
    ['/content/editorial/flight-discoveries.json', 404],
    ['/design/assets/science-island-v2.png', 404],
    ['/assets/science-world-v2.webp', 200],
  ]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, expected, route);
    await response.arrayBuffer();
  }

  // With every current gold card seen and an old missed card ready, the automatic
  // daily fallback must not choose the old card. Explicit recovery stays available.
  game.abandonEncounter(id, encounter.id);
  for (const card of defaultExplorationCatalog.active.filter((q) => q.difficulty === 'gold')) {
    const opened = game.makeEncounter(id, card, 'node');
    const item = JSON.parse(game.encounter(id, opened.id).question_json);
    game.answerEncounter(id, opened.id, 0, item.correct);
  }
  const archived = reviewedExplorationCatalog.active.find((q) =>
    q.regionId === 'science' && q.difficulty === 'gold' && q.id !== previous.id &&
    !defaultExplorationCatalog.activeIds.has(q.id));
  const missed = game.makeEncounter(id, archived, 'node');
  game.abandonEncounter(id, missed.id);
  now += DAY;
  game.configure(id, 'gold');
  assert.throws(() => game.openDaily(id), { code: 'NO_DISCOVERY' });
  assert.equal(game.reopenPending(id, missed.id).archived, true);
});
