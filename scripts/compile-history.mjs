import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { checkCatalogChoiceFairness } from './catalog-choice-fairness.mjs';

const checksum = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function buildHistoryBank(root) {
  const source = JSON.parse(
    await readFile(new URL('content/editorial/history.json', root), 'utf8'),
  );
  assert.equal(source.regionId, 'history');
  assert.equal(source.entries.length, 18);
  for (const grade of ['bronze', 'silver', 'gold'])
    assert.equal(source.entries.filter((entry) => entry.difficulty === grade).length, 6);
  const byTitle = new Map(source.entries.map((entry) => [entry.title, entry]));
  assert.equal(byTitle.size, source.entries.length);
  assert.equal(new Set(source.entries.map((entry) => entry.number)).size, source.entries.length);
  const questions = source.entries.map((entry) => {
    assert(/^[a-z]+$/.test(entry.slug));
    assert(entry.number >= 940 && entry.number <= 957);
    assert.equal(entry.distractors.length, 3);
    assert(!entry.prompt.includes(entry.title) && !entry.hint.includes(entry.title));
    const evidence = source.sources[entry.sourceKey];
    assert(evidence?.length === 3);
    const id = 'v1-history-' + checksum(['joseon', entry.slug]).slice(0, 12);
    const question = {
      id,
      conceptId: id,
      title: entry.title,
      regionId: 'history',
      difficulty: entry.difficulty,
      number: entry.number,
      topic: '조선의 기록과 삶',
      theme: '조선',
      discoveryTheme: '조선',
      quizTitle: '이 장면의 이름',
      prompt: entry.prompt,
      hint: entry.hint,
      choices: [entry.title, ...entry.distractors],
      correct: 0,
      learning: entry.learning,
      takeaway: entry.learning.oneLine,
      explanation: Object.values(entry.learning).join(' '),
      evidence: [
        {
          label: evidence[0],
          url: evidence[1],
          locator: evidence[2],
          checkedAt: source.reviewedAt,
          claim: entry.learning.oneLine,
          access: 'body-read',
        },
      ],
      distractorNotes: entry.distractors.map((choice) => {
        const other = byTitle.get(choice);
        assert(
          other && other.difficulty === entry.difficulty,
          'Same-grade option required: ' + choice,
        );
        return { choice, reason: `‘${choice}’의 뜻은 ‘${other.learning.oneLine}’이에요.` };
      }),
      prototypeEnabled: true,
      published: false,
      review: {
        status: 'editorial-reviewed',
        factChecked: true,
        distractorsChecked: true,
        gradeReviewed: true,
        gradeReviewMode: 'editorial-provisional',
        gradeCalibrated: false,
        learningUsefulnessChecked: true,
        reviewedBy: 'VEREUM editorial · AI source comparison',
        reviewedAt: source.reviewedAt,
      },
      art: { motif: entry.slug, brief: entry.title + '의 개념을 담은 조선 일러스트' },
    };
    assert(readyForPrototype(question), entry.title);
    return question;
  });
  checkCatalogChoiceFairness(questions);
  return {
    version: source.edition,
    mode: 'local-prototype-editorial',
    published: false,
    sha256: checksum(questions),
    questions,
  };
}

export async function compileHistoryBank(root) {
  const bank = await buildHistoryBank(root);
  await mkdir(new URL('content/reviewed/', root), { recursive: true });
  await writeFile(
    new URL('content/reviewed/history.json', root),
    JSON.stringify(bank, null, 2) + '\n',
  );
  return { version: bank.version, questions: bank.questions.length };
}
