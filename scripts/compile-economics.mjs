// 경제학 원고(content/drafts/economics-*.json)를 content/reviewed/economics.json으로 만들어요.
// 분야 개편 전이라 지금은 생활경제 섬(harbor)에 넣고, topic으로 '경제학'을 표시해요.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { illustrateCard } from './card-illustration.mjs';

// 회차 순서대로 읽어요. 앞 회차 카드의 번호가 바뀌지 않게 새 회차는 맨 뒤에 붙여요.
// key는 카드 id 해시에 들어가므로 한 번 정하면 바꾸지 않아요. 목록에서 앞에 있는 분야의 번호와 오답 뜻을 이어받으니 새 분야는 맨 아래에 더해요.
export const CATEGORIES = [
  {
    key: 'economics',
    version: '2026-12-22.economics8',
    drafts: [
      'economics-20261215.json',
      'economics-20261215-b2.json',
      'economics-20261215-b3.json',
      'economics-20261215-b4.json',
      'economics-20261215-b5.json',
      'economics-20261215-b6.json',
      'economics-20261215-r1.json',
      'economics-20261215-r2.json',
    ],
  },
  { key: 'finance', version: '2026-12-22.finance8', drafts: ['finance-20261215.json', 'finance-20261215-b2.json', 'finance-20261215-b3.json', 'finance-20261215-b4.json', 'finance-20261215-b5.json', 'finance-20261215-b6.json', 'finance-20261215-r1.json', 'finance-20261215-r2.json'] },
  { key: 'investment', version: '2026-12-22.investment8', drafts: ['investment-20261215.json', 'investment-20261215-b2.json', 'investment-20261215-r1.json', 'investment-20261215-b3.json', 'investment-20261215-b4.json', 'investment-20261215-b5.json', 'investment-20261215-b6.json', 'investment-20261215-r2.json'] },
  { key: 'civil-law', version: '2026-12-22.civil-law7', drafts: ['civil-law-20261216.json', 'civil-law-20261216-b2.json', 'civil-law-20261216-b3.json', 'civil-law-20261216-b4.json', 'civil-law-20261216-b5.json', 'civil-law-20261216-b6.json', 'civil-law-20261216-r2.json'] },
  { key: 'psychology', version: '2026-12-22.psychology7', drafts: ['psychology-20261216.json', 'psychology-20261216-b2.json', 'psychology-20261216-b3.json', 'psychology-20261216-b4.json', 'psychology-20261216-b5.json', 'psychology-20261216-b6.json', 'psychology-20261216-r1.json'] },
  { key: 'korean-history', version: '2026-12-23.korean-history1', drafts: ['korean-history-20261223.json', 'korean-history-20261223-b2.json', 'korean-history-20261223-b3.json', 'korean-history-20261223-b4.json', 'korean-history-20261223-b5.json', 'korean-history-20261223-b6.json'] },
  { key: 'world-history', version: '2026-12-23.world-history1', drafts: ['world-history-20261223.json', 'world-history-20261223-b2.json', 'world-history-20261223-b3.json', 'world-history-20261223-b4.json', 'world-history-20261223-b5.json', 'world-history-20261223-b6.json'] },
  { key: 'world-geography', version: '2026-12-23.world-geography1', drafts: ['world-geography-20261223.json', 'world-geography-20261223-b2.json', 'world-geography-20261223-b3.json', 'world-geography-20261223-b4.json', 'world-geography-20261223-b5.json', 'world-geography-20261223-b6.json'] },
  { key: 'astronomy', version: '2026-12-23.astronomy1', drafts: ['astronomy-20261223.json', 'astronomy-20261223-b2.json', 'astronomy-20261223-b3.json', 'astronomy-20261223-b4.json', 'astronomy-20261223-b5.json', 'astronomy-20261223-b6.json'] },
  { key: 'biology', version: '2026-12-23.biology1', drafts: ['biology-20261223.json', 'biology-20261223-b2.json', 'biology-20261223-b3.json', 'biology-20261223-b4.json', 'biology-20261223-b5.json', 'biology-20261223-b6.json'] },
];
const readJson = async (path, root) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const compileEconomics = async (root) => {
  const results = [];
  for (const [i, category] of CATEGORIES.entries())
    results.push(await compileCategory(root, category, CATEGORIES.slice(0, i).map((c) => c.key)));
  return results;
};

async function compileCategory(root, { key, version: VERSION, drafts: DRAFTS }, before) {
  const read = async (name) => (await readJson(`content/reviewed/${name}.json`, root)).questions;
  const [bank, discovery, history, harbor, ...earlier] = await Promise.all(
    ['bank', 'discovery', 'history', 'harbor-batch', ...before].map(read),
  );
  const sample = harbor[0];
  const drafts = await Promise.all(DRAFTS.map((name) => readJson('content/drafts/' + name, root)));
  let number = Math.max(
    ...[...explorationCards, ...bank, ...discovery, ...history, ...harbor, ...earlier.flat()].map(
      // 교체 카드 번호대(9000번 이상)는 빼고 세어요.
      (q) => (Number(q.number) < 9000 ? Number(q.number) : 0) || 0,
    ),
  );
  const terms = new Map(drafts.flatMap((draft) => draft.newTerms).map((row) => [row[0], row]));
  const cards = new Map();
  // 교체 원고(numberBase)는 따로 정한 번호대에서 매겨 앞 카드·다음 분야 번호를 밀지 않아요.
  for (const draft of drafts) {
    let base = draft.numberBase;
    for (const [difficulty, rows] of Object.entries(draft.rows))
      for (const [title] of rows) {
        const [, oneLine, why, example, limit, url] =
          terms.get(title) ?? assert.fail('No term for ' + title);
        const id = 'v1-harbor-' + hash([key, title]).slice(0, 12);
        cards.set(title, {
          id,
          conceptId: id,
          number: base ? base++ : ++number,
          regionId: 'harbor',
          difficulty,
          title,
          topic: draft.category,
          format: 'single_choice',
          takeaway: oneLine,
          explanation: [oneLine + '.', why, example, limit].join(' '),
          whyItMatters: why,
          learning: { oneLine, why, example, limit },
          evidence: [
            {
              label: new URL(url).hostname,
              url,
              locator: title,
              checkedAt: draft.checkedAt ?? '2026-12-15',
              claim: oneLine,
              access: 'body-read',
            },
          ],
          prototypeEnabled: true,
          published: false,
          review: { ...sample.review, reviewedAt: draft.checkedAt ?? '2026-12-15' },
          art: { ...sample.art, id, brief: title + ' 카드' },
        });
      }
  }
  const lines = new Map(
    [...discovery, ...harbor, ...earlier.flat(), ...cards.values()].map((q) => [
      q.title,
      q.learning.oneLine,
    ]),
  );
  // 너무 쉬워 출제에서 뺀 카드는 retired로 남겨 옛 기록·진행 중 문제가 계속 열리게 해요.
  const retiredTitles = new Set(drafts.flatMap((draft) => draft.retired ?? []));
  const archivedLines = new Map(bank.map((q) => [q.title, q.learning?.oneLine]));
  const compiled = drafts
    .flatMap((draft) => Object.values(draft.rows))
    .flatMap((rows) =>
      rows.map(([title, prompt, hint, ...distractors]) => {
        const question = {
          ...cards.get(title),
          prompt,
          hint,
          choices: [title, ...distractors],
          correct: 0,
          quizTitle: '이 장면의 이름',
          distractorNotes: distractors.map((choice) => {
            // 뺀 카드끼리는 옛 보기를 그대로 둬요(보관용). 출제 카드는 출제 중인 카드만 보기로 써요.
            const line = lines.get(choice) ?? (retiredTitles.has(title) ? archivedLines.get(choice) : undefined);
            assert(line, 'Missing comparison: ' + choice);
            return { choice, reason: `‘${choice}’의 뜻은 ‘${line}’이에요.` };
          }),
        };
        assert(readyForPrototype(question), title);
        return question;
      }),
    );
  const questions = compiled.filter((q) => !retiredTitles.has(q.title));
  const retired = compiled.filter((q) => retiredTitles.has(q.title));
  assert.equal(retired.length, retiredTitles.size, 'Unknown retired title');
  assert.equal(new Set(compiled.map((q) => q.id)).size, terms.size);
  assert.equal(new Set(compiled.map((q) => q.number)).size, compiled.length, 'Serial conflict');
  // 예비 벡터 그림(옛 화면용). 새 화면은 public/assets/edition/cards/의 WebP를 써요.
  await mkdir(new URL('public/assets/cards/', root), { recursive: true });
  for (const q of compiled)
    await writeFile(new URL(`public/assets/cards/${q.id}.svg`, root), illustrateCard(q));
  await writeFile(
    new URL(`content/reviewed/${key}.json`, root),
    JSON.stringify(
      {
        version: VERSION,
        mode: 'local-prototype-editorial',
        published: false,
        sha256: hash(questions),
        questions,
        ...(retired.length ? { retired } : {}),
      },
      null,
      2,
    ) + '\n',
  );
  return { version: VERSION, active: questions.length };
}
