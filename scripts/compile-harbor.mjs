// 생활경제 270문항(content/drafts)을 content/reviewed/harbor-batch.json으로 만들어요.
// 900문제 은행에 있는 낱말은 그 카드의 id·일련번호·해설을 그대로 쓰고, 새 낱말만 번호를 새로 붙여요.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { illustrateCard } from './card-illustration.mjs';

const VERSION = '2026-12-15.harbor2';
const FILES = {
  bronze: 'harbor-batch-20261213',
  silver: 'harbor-batch2-silver',
  gold: 'harbor-batch2-gold',
};
// 브론즈 난도 점검 교체본: retired 낱말은 출제에서 빼고(은행 카드라 보관 목록에 남아요), 새 낱말은 numberBase 번호대를 써요.
const REPLACEMENT = 'harbor-20261215-r1';
const readJson = async (path, root) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function compileHarborBatch(root) {
  const bank = (await readJson('content/reviewed/bank.json', root)).questions;
  const discovery = (await readJson('content/reviewed/discovery.json', root)).questions;
  const history = (await readJson('content/reviewed/history.json', root)).questions;
  const byTitle = new Map(bank.filter((q) => q.regionId === 'harbor').map((q) => [q.title, q]));
  const sample = byTitle.values().next().value;
  let number = Math.max(
    ...[...explorationCards, ...bank, ...discovery, ...history].map((q) => Number(q.number) || 0),
  );

  const drafts = {};
  for (const [tier, name] of Object.entries(FILES))
    drafts[tier] = await readJson(`content/drafts/${name}.json`, root);
  const replacement = await readJson(`content/drafts/${REPLACEMENT}.json`, root);
  let base = replacement.numberBase;
  const retired = new Set(replacement.retired);
  const fresh = new Map(
    [...Object.values(drafts), replacement]
      .flatMap((d) => d.newTerms ?? [])
      .map((row) => [row[0], row]),
  );

  const card = (title, difficulty) => {
    const known = byTitle.get(title);
    if (known) return { ...known, difficulty };
    const [, oneLine, why, example, limit, url] =
      fresh.get(title) ?? assert.fail('No card for ' + title);
    const id = 'v1-harbor-' + hash(['harbor-batch', title]).slice(0, 12);
    return {
      id,
      conceptId: id,
      number: replacing.has(title) ? base++ : ++number,
      regionId: 'harbor',
      difficulty,
      title,
      topic: '생활경제',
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
    };
  };

  const replacing = new Set(Object.values(replacement.rows).flat().map(([title]) => title));
  const rows = [
    ...Object.entries(drafts).flatMap(([tier, d]) =>
      (d.rows ?? d.regions.harbor[tier]).map((row) => [tier, ...row]),
    ),
    ...Object.entries(replacement.rows).flatMap(([tier, list]) => list.map((row) => [tier, ...row])),
  ].filter(([, title]) => !retired.has(title));
  assert(
    [...retired].every((title) => byTitle.has(title)),
    'Only bank cards can be retired here (they stay archived)',
  );
  const cards = new Map(rows.map(([tier, title]) => [title, card(title, tier)]));
  const lines = new Map(
    [...bank, ...discovery, ...cards.values()].map((q) => [q.title, q.learning.oneLine]),
  );
  const questions = rows.map(([, title, prompt, hint, ...distractors]) => {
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
  });
  assert.equal(new Set(questions.map((q) => q.id)).size, 270);
  await mkdir(new URL('content/reviewed/', root), { recursive: true });
  // 새 낱말 카드의 예비 벡터 그림(은행 카드는 이미 있어요).
  await mkdir(new URL('public/assets/cards/', root), { recursive: true });
  for (const q of questions.filter((q) => fresh.has(q.title)))
    await writeFile(new URL(`public/assets/cards/${q.id}.svg`, root), illustrateCard(q));
  await writeFile(
    new URL('content/reviewed/harbor-batch.json', root),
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
  return { version: VERSION, active: questions.length, newTerms: fresh.size };
}
