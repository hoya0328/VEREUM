// 경제학 원고(content/drafts/economics-*.json)를 content/reviewed/economics.json으로 만들어요.
// 분야 개편 전이라 지금은 생활경제 섬(harbor)에 넣고, topic으로 '경제학'을 표시해요.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { illustrateCard } from './card-illustration.mjs';

// 회차 순서대로 읽어요. 앞 회차 카드의 번호가 바뀌지 않게 새 회차는 맨 뒤에 붙여요.
// key는 카드 id 해시에 들어가므로 한 번 정하면 바꾸지 않아요. before는 번호와 오답 뜻을 이어받을 앞 분야예요.
export const CATEGORIES = [
  {
    key: 'economics',
    version: '2026-12-15.economics6',
    drafts: [
      'economics-20261215.json',
      'economics-20261215-b2.json',
      'economics-20261215-b3.json',
      'economics-20261215-b4.json',
      'economics-20261215-b5.json',
      'economics-20261215-b6.json',
    ],
    before: [],
  },
  { key: 'finance', version: '2026-12-15.finance6', drafts: ['finance-20261215.json', 'finance-20261215-b2.json', 'finance-20261215-b3.json', 'finance-20261215-b4.json', 'finance-20261215-b5.json', 'finance-20261215-b6.json'], before: ['economics'] },
  { key: 'investment', version: '2026-12-15.investment2', drafts: ['investment-20261215.json', 'investment-20261215-b2.json'], before: ['economics', 'finance'] },
];
const readJson = async (path, root) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const compileEconomics = async (root) => {
  const results = [];
  for (const category of CATEGORIES)
    if (category.drafts.length) results.push(await compileCategory(root, category));
  return results;
};

async function compileCategory(root, { key, version: VERSION, drafts: DRAFTS, before }) {
  const read = async (name) => (await readJson(`content/reviewed/${name}.json`, root)).questions;
  const [bank, discovery, history, harbor, ...earlier] = await Promise.all(
    ['bank', 'discovery', 'history', 'harbor-batch', ...before].map(read),
  );
  const sample = harbor[0];
  const drafts = await Promise.all(DRAFTS.map((name) => readJson('content/drafts/' + name, root)));
  let number = Math.max(
    ...[...explorationCards, ...bank, ...discovery, ...history, ...harbor, ...earlier.flat()].map(
      (q) => Number(q.number) || 0,
    ),
  );
  const terms = new Map(drafts.flatMap((draft) => draft.newTerms).map((row) => [row[0], row]));
  const cards = new Map();
  for (const draft of drafts)
    for (const [difficulty, rows] of Object.entries(draft.rows))
      for (const [title] of rows) {
        const [, oneLine, why, example, limit, url] =
          terms.get(title) ?? assert.fail('No term for ' + title);
        const id = 'v1-harbor-' + hash([key, title]).slice(0, 12);
        cards.set(title, {
          id,
          conceptId: id,
          number: ++number,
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
              checkedAt: '2026-12-15',
              claim: oneLine,
              access: 'body-read',
            },
          ],
          prototypeEnabled: true,
          published: false,
          review: { ...sample.review, reviewedAt: '2026-12-15' },
          art: { ...sample.art, id, brief: title + ' 카드' },
        });
      }
  const lines = new Map(
    [...discovery, ...harbor, ...earlier.flat(), ...cards.values()].map((q) => [
      q.title,
      q.learning.oneLine,
    ]),
  );
  const questions = drafts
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
            assert(lines.has(choice), 'Missing comparison: ' + choice);
            return { choice, reason: `‘${choice}’의 뜻은 ‘${lines.get(choice)}’이에요.` };
          }),
        };
        assert(readyForPrototype(question), title);
        return question;
      }),
    );
  assert.equal(new Set(questions.map((q) => q.id)).size, terms.size);
  // 예비 벡터 그림(옛 화면용). 새 화면은 public/assets/edition/cards/의 WebP를 써요.
  await mkdir(new URL('public/assets/cards/', root), { recursive: true });
  for (const q of questions)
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
      },
      null,
      2,
    ) + '\n',
  );
  return { version: VERSION, active: questions.length };
}
