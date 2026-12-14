import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkCatalogChoiceFairness } from '../scripts/catalog-choice-fairness.mjs';

const read = async (path) => JSON.parse(await readFile(path, 'utf8'));
const plain = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, '');

// 문제 행은 [제목, 발문, 힌트, 오답1, 오답2, 오답3]. 정답은 제목이다.
test('생활경제 draft + active: 100 per tier, every row can join the pool without breaking choice rules', async () => {
  const bronze = await read('content/drafts/harbor-batch-20261213.json');
  const first = bronze.regions.harbor;
  const files = await Promise.all(
    ['silver', 'gold'].map((tier) => read(`content/drafts/harbor-batch2-${tier}.json`)),
  );
  const bank = (await read('content/reviewed/bank.json')).questions.filter(
    (q) => q.regionId === 'harbor',
  );
  const active = (await read('content/reviewed/discovery.json')).questions;
  const byTitle = new Map([...bank, ...active].map((q) => [q.title, q]));
  const problems = [];
  // 검수에서 등급을 옮긴 은행 용어. 출제를 켤 때 bank.json 등급도 같이 바꾼다.
  const fixed = new Set(active.map((q) => q.title));
  for (const [title, grade] of Object.entries(bronze.regraded)) {
    const card = byTitle.get(title);
    if (!card || card.difficulty === grade || fixed.has(title)) problems.push(`${title}: 등급 이동이 잘못됨`);
    else byTitle.set(title, { ...card, difficulty: grade });
  }

  for (const { grade, newTerms } of files)
    for (const term of newTerms) {
      const [title, ...text] = term;
      if (term.length !== 6 || text.some((s) => !s) || !term[5].startsWith('https://'))
        problems.push(`${title}: 새 용어 설명이 비어 있음`);
      if (byTitle.has(title)) problems.push(`${title}: 이미 있는 용어`);
      byTitle.set(title, { regionId: 'harbor', difficulty: grade, title });
    }

  const rows = [
    ...Object.entries(first).flatMap(([grade, list]) => list.map((row) => [grade, row])),
    ...files.flatMap(({ grade, rows }) => rows.map((row) => [grade, row])),
  ];
  const used = new Set(active.map((q) => q.title));
  const added = [];
  for (const [grade, [title, prompt, hint, ...distractors]] of rows) {
    const card = byTitle.get(title);
    if (!card || card.difficulty !== grade || used.has(title))
      problems.push(`${title}: 원고에 없거나 등급이 다르거나 중복`);
    used.add(title);
    if (plain(prompt).includes(plain(title)) || plain(hint).includes(plain(title)))
      problems.push(`${title}: 발문·힌트에 정답`);
    if (distractors.length !== 3 || new Set([title, ...distractors]).size !== 4)
      problems.push(`${title}: 보기 4개가 아님`);
    for (const other of distractors)
      if (byTitle.get(other)?.difficulty !== grade)
        problems.push(`${title}: 오답 ‘${other}’(${byTitle.get(other)?.difficulty ?? '없음'})`);
    added.push({ ...card, prompt, hint, choices: [title, ...distractors], correct: 0 });
  }
  assert.deepEqual(problems, []);

  const all = [...active, ...added];
  const harbor = all.filter((q) => q.regionId === 'harbor');
  for (const tier of ['bronze', 'silver', 'gold'])
    assert.equal(harbor.filter((q) => q.difficulty === tier).length, 100, tier);
  assert.equal(new Set(harbor.map((q) => plain(q.prompt))).size, 300, '같은 발문이 있음');
  checkCatalogChoiceFairness(all);
});
