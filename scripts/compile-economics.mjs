// 새 화면 분야마다 원고(content/drafts/<분야>-*.json)를 content/reviewed/<분야>.json으로 만들어요.
// 기존 id·기록을 지키려고 섬(regionId)은 모두 harbor로 두고, 분야는 topic으로 구분해요(server/edition-categories.mjs).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { illustrateCard } from './card-illustration.mjs';

// 회차 순서대로 읽어요. 앞 회차 카드의 번호가 바뀌지 않게 새 회차는 맨 뒤에 붙여요.
// key는 카드 id 해시에 들어가므로 한 번 정하면 바꾸지 않아요. firstNumber는 그 분야 첫 카드 번호이고, 앞에 있는 분야의 오답 뜻을 이어받으니 새 분야는 맨 아래에 더해요.
export const CATEGORIES = [
  {
    key: 'economics',
    firstNumber: 993,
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
  { key: 'finance', firstNumber: 1293, version: '2026-12-22.finance8', drafts: ['finance-20261215.json', 'finance-20261215-b2.json', 'finance-20261215-b3.json', 'finance-20261215-b4.json', 'finance-20261215-b5.json', 'finance-20261215-b6.json', 'finance-20261215-r1.json', 'finance-20261215-r2.json'] },
  { key: 'investment', firstNumber: 1593, version: '2026-12-22.investment8', drafts: ['investment-20261215.json', 'investment-20261215-b2.json', 'investment-20261215-r1.json', 'investment-20261215-b3.json', 'investment-20261215-b4.json', 'investment-20261215-b5.json', 'investment-20261215-b6.json', 'investment-20261215-r2.json'] },
  { key: 'civil-law', firstNumber: 1893, version: '2026-12-22.civil-law7', drafts: ['civil-law-20261216.json', 'civil-law-20261216-b2.json', 'civil-law-20261216-b3.json', 'civil-law-20261216-b4.json', 'civil-law-20261216-b5.json', 'civil-law-20261216-b6.json', 'civil-law-20261216-r2.json'] },
  { key: 'psychology', firstNumber: 2193, version: '2026-12-22.psychology7', drafts: ['psychology-20261216.json', 'psychology-20261216-b2.json', 'psychology-20261216-b3.json', 'psychology-20261216-b4.json', 'psychology-20261216-b5.json', 'psychology-20261216-b6.json', 'psychology-20261216-r1.json'] },
  { key: 'korean-history', firstNumber: 2493, version: '2026-12-23.korean-history1', drafts: ['korean-history-20261223.json', 'korean-history-20261223-b2.json', 'korean-history-20261223-b3.json', 'korean-history-20261223-b4.json', 'korean-history-20261223-b5.json', 'korean-history-20261223-b6.json'] },
  { key: 'world-history', firstNumber: 2793, version: '2026-12-23.world-history1', drafts: ['world-history-20261223.json', 'world-history-20261223-b2.json', 'world-history-20261223-b3.json', 'world-history-20261223-b4.json', 'world-history-20261223-b5.json', 'world-history-20261223-b6.json'] },
  { key: 'world-geography', firstNumber: 3093, version: '2026-12-23.world-geography1', drafts: ['world-geography-20261223.json', 'world-geography-20261223-b2.json', 'world-geography-20261223-b3.json', 'world-geography-20261223-b4.json', 'world-geography-20261223-b5.json', 'world-geography-20261223-b6.json'] },
  { key: 'astronomy', firstNumber: 3393, version: '2026-12-23.astronomy1', drafts: ['astronomy-20261223.json', 'astronomy-20261223-b2.json', 'astronomy-20261223-b3.json', 'astronomy-20261223-b4.json', 'astronomy-20261223-b5.json', 'astronomy-20261223-b6.json'] },
  { key: 'biology', firstNumber: 3693, version: '2026-12-23.biology1', drafts: ['biology-20261223.json', 'biology-20261223-b2.json', 'biology-20261223-b3.json', 'biology-20261223-b4.json', 'biology-20261223-b5.json', 'biology-20261223-b6.json'] },
];
const readJson = async (path, root) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const compileEconomics = async (root) => {
  const results = [];
  for (const [i, category] of CATEGORIES.entries())
    results.push(await compileCategory(root, category, CATEGORIES.slice(0, i).map((c) => c.key)));
  return results;
};

async function compileCategory(root, { key, firstNumber, version: VERSION, drafts: DRAFTS }, before) {
  const read = async (name) => (await readJson(`content/reviewed/${name}.json`, root)).questions;
  const [bank, discovery, history, harbor, ...earlier] = await Promise.all(
    ['bank', 'discovery', 'history', 'harbor-batch', ...before].map(read),
  );
  const sample = harbor[0];
  const drafts = await Promise.all(DRAFTS.map((name) => readJson('content/drafts/' + name, root)));
  let serial = firstNumber - 1; // 앞 분야 카드가 바뀌어도 번호가 밀리지 않게 분야마다 시작 번호를 고정해요.
  const terms = new Map(drafts.flatMap((draft) => draft.newTerms).map((row) => [row[0], row]));
  const cards = new Map();
  // 숨긴 옛 묶음(생활경제·발견·조선)에 같은 이름이 있으면 그 카드를 데려와요. id·번호·그림과 모은 기록이 이어져요.
  const hidden = new Map([...harbor, ...discovery, ...history].map((q) => [q.title, q]));
  // 교체 원고(numberBase)는 따로 정한 번호대에서 매겨 앞 카드·다음 분야 번호를 밀지 않아요.
  for (const draft of drafts) {
    let base = draft.numberBase;
    for (const [difficulty, rows] of Object.entries(draft.rows))
      for (const row of rows) {
        const number = base ? base++ : ++serial;
        if (!row) continue; // 지운 카드의 빈자리. 뒤 카드 번호가 밀리지 않게 남겨요.
        const [title] = row;
        const [, oneLine, why, example, limit, url] =
          terms.get(title) ?? assert.fail('No term for ' + title);
        const kept = hidden.get(title);
        const id = kept?.id ?? 'v1-harbor-' + hash([key, title]).slice(0, 12);
        cards.set(title, {
          id,
          conceptId: id,
          number: kept?.number ?? number,
          regionId: 'harbor',
          difficulty: draft.tiers?.[title] ?? difficulty, // tiers: 검수로 등급만 옮긴 카드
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
  const questions = drafts
    .flatMap((draft) => Object.values(draft.rows))
    .flatMap((rows) =>
      rows.filter(Boolean).map(([title, prompt, hint, ...distractors]) => {
        const question = {
          ...cards.get(title),
          prompt,
          hint,
          choices: [title, ...distractors],
          correct: 0,
          quizTitle: '이 장면의 이름',
          distractorNotes: distractors.map((choice) => {
            const line = lines.get(choice);
            assert(line, 'Missing comparison: ' + choice);
            return { choice, reason: `‘${choice}’의 뜻은 ‘${line}’이에요.` };
          }),
        };
        assert(readyForPrototype(question), title);
        return question;
      }),
    );
  assert.equal(new Set(questions.map((q) => q.id)).size, terms.size);
  assert.equal(new Set(questions.map((q) => q.number)).size, questions.length, 'Serial conflict');
  // 예비 벡터 그림(옛 화면용). 새 화면은 public/assets/edition/cards/의 WebP를 써요.
  await mkdir(new URL('public/assets/cards/', root), { recursive: true });
  const original = new Set(bank.map((q) => q.id)); // 처음 900장의 그림은 원래 파일 그대로 둬요
  for (const q of questions.filter((q) => !original.has(q.id)))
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
