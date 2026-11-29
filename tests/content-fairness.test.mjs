import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadContentDrafts, readyForPublication } from '../scripts/content-library.mjs';
import { encounter, collectible } from '../public/exploration-ui.js';
import { drawDailyCard } from '../public/daily-draw.js';
import { cardMetadata } from '../server/exploration-bank.mjs';

const region = { id: 'harbor', name: '무역항', domain: '생활경제', image: '/assets/harbor.webp' };
const escape = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const context = (card, phase = 'question') => ({
  state: { regions: [{ ...region, id: card.regionId }], lives: { available: 3 } },
  encounter: {
    card,
    phase,
    mode: 'daily',
    prompt: '본문',
    choices: card.choices,
    answers: [],
    hint: '구별 조건',
  },
  esc: escape,
  icon: () => '',
});

test('공정성 편집은 900개 카드 ID·이름·번호·섬·등급과 미승인 상태를 보존한다', async () => {
  const old = JSON.parse(
    await readFile('content/history/2026-11-03.draft1/questions.json', 'utf8'),
  );
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  assert.deepEqual(
    questions.map(({ id, conceptId, title, number, regionId, difficulty }) => ({
      id,
      conceptId,
      title,
      number,
      regionId,
      difficulty,
    })),
    old.questions.map(({ id, conceptId, title, number, regionId, difficulty }) => ({
      id,
      conceptId,
      title,
      number,
      regionId,
      difficulty,
    })),
  );
  assert(questions.every((q) => !readyForPublication(q) && !q.published && !q.review.factChecked));
  assert.equal(questions.filter((q) => q.fairnessReview?.stage === 1).length, 11);
});

test('브론즈 300개는 첫 문제·힌트 제목에서 정답 이름을 숨기고 결과 카드에는 고유 이름을 유지한다', async () => {
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  const bronze = questions.filter((q) => q.difficulty === 'bronze');
  assert.equal(bronze.length, 300);
  for (const card of bronze) {
    for (const phase of ['question', 'hint']) {
      const html = encounter(context(card, phase));
      const heading = html.match(/class="learning-meta">([\s\S]*?)<\/div>/)?.[1];
      assert(
        heading && !heading.includes(card.title) && !heading.includes(card.choices[card.correct]),
        card.id,
      );
      assert(!html.includes(`/assets/cards/${card.id}.svg`), card.id);
    }
    assert(collectible(context(card), card).includes(escape(card.title)));
  }
  const legacy = {
    id: 'exchange-bronze',
    title: '환율의 방향',
    difficulty: 'bronze',
    regionId: 'harbor',
    choices: ['A', 'B', 'C', 'D'],
  };
  assert(!encounter(context(legacy)).includes('question-topic">환율의 방향'));
  assert.equal(cardMetadata({ ...legacy, quizTitle: '출제 제목' }).quizTitle, '출제 제목');
});

test('중첩 보기 7개는 상하위 명칭을 같은 정의의 오답으로 두지 않으며 각 오답에 개별 이유를 둔다', async () => {
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  const byTitle = new Map(questions.map((q) => [q.title, q]));
  for (const [title, excluded] of [
    ['예금', '적금'],
    ['피싱', '스미싱'],
    ['악성코드', '랜섬웨어'],
    ['업데이트', '보안패치'],
    ['재활용', '재사용'],
  ])
    assert(!byTitle.get(title).choices.includes(excluded), title);
  assert.match(byTitle.get('살균').prompt, /영양세포.*포자/);
  assert.match(byTitle.get('냉장').prompt, /얼리지/);
  assert.match(byTitle.get('생물농축').prompt, /bioconcentration.*먹이 섭취를 제외/);
  assert.match(byTitle.get('일사부재리').prompt, /헌법 제13조 제1항.*형사처벌/);
  assert.match(byTitle.get('사실').choices[byTitle.get('사실').correct], /참인지는 따로 확인/);
  for (const q of questions.filter((q) => q.fairnessReview)) {
    assert.equal(q.distractorNotes.length, 3);
    assert.equal(new Set(q.distractorNotes.map((note) => note.reason)).size, 3);
    assert(q.evidence.every((e) => e.url.startsWith('https://') && e.locator && e.checkedAt));
  }
});

// Minimal DOM boundary: execute the real draw function and its flip/cancel handlers.
// Browser verification additionally checks the actual rendered dialog.
class Element extends EventTarget {
  attrs = {};
  textContent = '';
  classList = { add() {}, remove() {} };
  setAttribute(name, value) {
    this.attrs[name] = value;
  }
  focus() {}
}
class Dialog extends Element {
  innerHTML = '';
  open = false;
  nodes = new Map();
  querySelector(selector) {
    if (!this.nodes.has(selector)) this.nodes.set(selector, new Element());
    return this.nodes.get(selector);
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  }
}

test('오늘 카드 뒤집기도 브론즈 이름·SVG·접근성 이름을 노출하지 않고 취소할 수 있다', async () => {
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  for (const card of [
    questions.find((q) => q.title === '예금'),
    { id: 'exchange-bronze', title: '환율의 방향', difficulty: 'bronze', number: 1 },
  ]) {
    const dialog = new Dialog(),
      controller = new AbortController();
    const drawn = drawDailyCard({
      dialog,
      encounter: { card, mode: 'daily' },
      region,
      esc: escape,
      signal: controller.signal,
    });
    assert(!dialog.innerHTML.includes(card.title));
    assert(!dialog.innerHTML.includes('/assets/cards/'));
    assert(dialog.innerHTML.includes(`/assets/illustrated/${region.id}-chapter.webp`));
    assert(!dialog.innerHTML.includes(`/assets/illustrated/${card.id}.webp`));
    dialog.querySelector('.draw-card').dispatchEvent(new Event('click'));
    assert(!dialog.querySelector('.draw-card').attrs['aria-label'].includes(card.title));
    assert.equal(dialog.querySelector('[data-draw-next]').textContent, '문제 펼치기');
    controller.abort();
    assert.equal(await drawn, false);
    assert.equal(dialog.open, false);
    assert.equal(dialog.innerHTML, '');
  }
});
