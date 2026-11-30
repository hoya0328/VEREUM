import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { knowledgeNotebook } from '../server/knowledge-notebook.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import {
  filterNotebookEntries,
  renderNotebook,
  createNotebookText,
  downloadNotebook,
} from '../public/knowledge-notebook.js';

function fixture(t) {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-12-01T00:21:00+09:00'),
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('a'.repeat(64)),
    other = game.identify('b'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'civic');
  const collect = (player = owner, region = 'harbor') => {
    const encounter = game.openNode(player, region, 'bronze', 0);
    const question = JSON.parse(game.encounter(player, encounter.id).question_json);
    const result = game.answerEncounter(player, encounter.id, 0, question.correct);
    game.acknowledgeEncounter(player, encounter.id);
    return result.card.id;
  };
  return { game, owner, other, collect };
}
function snapshot(game) {
  return game
    .all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .map(({ name }) => [name, game.all(`SELECT * FROM "${name}" ORDER BY rowid`)]);
}
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const ctx = { esc };

test('지식 노트는 실제 소유자의 저장 메모만 반환하고 다른 사용자는 자신의 메모만 본다', (t) => {
  const { game, owner, other, collect } = fixture(t);
  const mine = collect(),
    theirs = collect(other);
  game.updateJournal(owner, mine, { note: '우리집 우유 가격을 비교하기', revision: 0 });
  game.updateJournal(other, theirs, { note: '다른 사용자의 사적인 생각', revision: 0 });
  const before = snapshot(game);
  const data = knowledgeNotebook(game, owner);
  assert.equal(data.entries.length, 1);
  assert.equal(data.entries[0].id, mine);
  assert.equal(data.entries[0].note, '우리집 우유 가격을 비교하기');
  assert(!JSON.stringify(data).includes('다른 사용자의 사적인 생각'));
  assert.equal(knowledgeNotebook(game, other).entries[0].note, '다른 사용자의 사적인 생각');
  assert.deepEqual(
    snapshot(game),
    before,
    'read model never changes lives, points, ledger, sessions or data',
  );
  assert.throws(() => knowledgeNotebook(game, 'unknown-player'), { code: 'NOT_FOUND' });
});

test('메모 없는 카드·공백 메모·미수집 진행문제의 비정상 journal 행은 노트에 나타나지 않는다', (t) => {
  const { game, owner, collect } = fixture(t);
  const empty = collect(),
    blank = collect();
  game.updateJournal(owner, empty, { saved: true });
  game.updateJournal(owner, blank, { note: ' \n\t　 ', revision: 0 });
  const pending = game.openDaily(owner),
    cardId = game.encounter(owner, pending.id).card_id;
  game.run(
    'INSERT INTO personal_cards(player_id,card_id,saved,note,revision,updated_at) VALUES(?,?,?,?,?,?)',
    owner,
    cardId,
    1,
    '미수집으로 노출하면 안 되는 메모',
    1,
    game.now(),
  );
  const before = snapshot(game);
  assert.deepEqual(knowledgeNotebook(game, owner), { entries: [] });
  assert.deepEqual(snapshot(game), before);
});

test('현재 카드와 원래27개 보관 카드의 ID/메모를 유지하고 최신 저장순으로 정렬한다', (t) => {
  const { game, owner, collect } = fixture(t);
  const current = collect();
  game.updateJournal(owner, current, { note: '현재 카드 메모', revision: 0 });
  const legacy = explorationCards[0];
  assert(game.explorationCatalog.byId.has(legacy.id));
  game.run(
    'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,?)',
    owner,
    legacy.id,
    game.now(),
    0,
  );
  game.updateJournal(owner, legacy.id, { note: '이전 27개 카드의 메모', revision: 0 });
  game.run(
    'UPDATE personal_cards SET updated_at=? WHERE player_id=? AND card_id=?',
    game.now() + 1,
    owner,
    legacy.id,
  );
  const before = snapshot(game);
  const entries = knowledgeNotebook(game, owner).entries;
  assert.deepEqual(
    entries.map((entry) => [entry.id, entry.archived]),
    [
      [legacy.id, true],
      [current, false],
    ],
  );
  assert.equal(entries[0].title, legacy.title);
  assert.equal(entries[0].note, '이전 27개 카드의 메모');
  assert.deepEqual(Object.keys(entries[0]).sort(), [
    'archived',
    'difficulty',
    'id',
    'note',
    'regionId',
    'summary',
    'title',
    'updatedAt',
  ]);
  assert.deepEqual(snapshot(game), before);
});

const entries = [
  {
    id: 'test-price',
    title: '단위가격',
    regionId: 'harbor',
    difficulty: 'bronze',
    summary: '같은 단위로 비교한 가격',
    note: '우유 살 때 100mL 가격 비교\n내 생각 <img src=x onerror=alert(1)>',
    updatedAt: Date.parse('2026-11-30T15:10:00Z'),
    archived: false,
    playerId: 'not-for-export',
    recoveryKey: 'private-key-not-for-export',
    correct: 'hidden-answer-not-for-export',
  },
  {
    id: 'test-star',
    title: '광년',
    regionId: 'science',
    difficulty: 'silver',
    summary: '빛이 일 년 동안 간 거리',
    note: '시간이 아닌 거리 😀',
    updatedAt: Date.parse('2026-11-29T12:00:00Z'),
    archived: true,
  },
];

test('노트 검색은 단어·뜻·개인 메모·분야를 찾고 NFC 정규화와 빈 결과를 지원한다', () => {
  assert.equal(filterNotebookEntries(entries, '단위').length, 1);
  assert.equal(filterNotebookEntries(entries, '우유').length, 1);
  assert.equal(filterNotebookEntries(entries, '사회').length, 0);
  assert.equal(filterNotebookEntries(entries, '우주').length, 1);
  assert.equal(filterNotebookEntries(entries, '광년'.normalize('NFD'))[0].id, 'test-star');
  assert.equal(
    filterNotebookEntries([
      ...entries,
      entries[0],
      { ...entries[0], id: '../bad' },
      { ...entries[0], id: 'empty', note: '\n ' },
    ]).length,
    2,
  );
});

test('노트 HTML은 메모·검색어의 HTML을 실행하지 않고 TXT 저장 범위와 빈 상태를 정확히 표시한다', () => {
  const html = renderNotebook(ctx, { entries });
  assert(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert(!html.includes('<img src=x'));
  assert(html.includes('전체 메모 2개 저장'));
  assert(html.includes('개인 메모가 포함된 텍스트 파일'));
  assert(html.includes('2026. 12. 01.'));
  assert(html.includes('data-action="explore-card" data-card="test-price"'));
  const filtered = renderNotebook(ctx, { entries }, '우유');
  assert(filtered.includes('검색 결과 1개 저장'));
  assert(!filtered.includes('시간이 아닌 거리'));
  const missing = renderNotebook(ctx, { entries }, '"><script>bad()</script>');
  assert(!missing.includes('<script>'));
  assert(missing.includes('disabled'));
  const empty = renderNotebook(ctx, { entries: [] });
  assert(empty.includes('모은 카드 보러 가기'));
  assert(!empty.includes('data-action="notebook-download"'));
});

test('TXT는 현재 검색결과의 메모와 지식만 포함하며 계정/정답/복구키 필드는 제외한다', () => {
  const text = createNotebookText(entries, { query: '우유' });
  assert(text.includes('검색 결과 1개'));
  assert(text.includes(entries[0].note), 'HTML-looking note is literal plain text');
  assert(!text.includes(entries[1].note));
  for (const value of [
    'not-for-export',
    'private-key-not-for-export',
    'hidden-answer-not-for-export',
    'test-price',
  ])
    assert(!text.includes(value));
  assert(createNotebookText(entries).includes('전체 메모 2개'));
});

test('노트 다운로드는 UTF8 TXT만 저장 요청하고 현재 문서 탐색을 막으며 오류에도 URL을 해제한다', async (t) => {
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldCreate = URL.createObjectURL,
    oldRevoke = URL.revokeObjectURL,
    oldTimer = globalThis.setTimeout;
  const events = [],
    links = [],
    blobs = [];
  t.after(() => {
    doc ? Object.defineProperty(globalThis, 'document', doc) : delete globalThis.document;
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    globalThis.setTimeout = oldTimer;
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      body: { appendChild() {} },
      createElement() {
        const link = {
          click() {
            events.push('click');
          },
          remove() {
            events.push('remove');
          },
        };
        links.push(link);
        return link;
      },
    },
  });
  URL.createObjectURL = (blob) => {
    blobs.push(blob);
    return 'blob:private-notebook';
  };
  URL.revokeObjectURL = (url) => events.push(url);
  globalThis.setTimeout = (callback) => {
    callback();
    return 0;
  };
  const result = downloadNotebook(entries, { query: '우유' });
  assert.equal(result.count, 1);
  assert.equal(result.fileName, 'VEREUM-나의지식노트.txt');
  assert.equal(blobs[0].type, 'text/plain;charset=utf-8');
  assert((await blobs[0].text()).includes(entries[0].note));
  assert.equal(links[0].target, '_blank');
  assert.equal(links[0].rel, 'noopener noreferrer');
  assert.deepEqual(events, ['click', 'remove', 'blob:private-notebook']);
  assert.throws(() => downloadNotebook(entries, { query: '없는 메모' }), /저장할 메모가 없어요/);
  document.createElement = () => ({
    click() {
      throw new Error('denied');
    },
    remove() {},
  });
  assert.throws(() => downloadNotebook(entries), /denied/);
  assert.equal(events.at(-1), 'blob:private-notebook');
});
