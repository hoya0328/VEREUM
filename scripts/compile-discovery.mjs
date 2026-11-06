import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readyForPrototype } from '../server/content-policy.mjs';
import { illustrateCard } from './card-illustration.mjs';
import { checkCatalogChoiceFairness } from './catalog-choice-fairness.mjs';

const regions = ['harbor', 'civic', 'science'];
const grades = ['bronze', 'silver', 'gold'];
const astronomyTopics = new Set(['하늘과 우주', '우주 뉴스 이어 읽기', '우주 사진을 읽는 법']);
const readJson = async (path, root) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function buildDiscoveryBank(root, original) {
  const plan = await readJson('content/editorial/discovery.json', root);
  const flight = await readJson('content/editorial/flight-discoveries.json', root);
  const flightCards = flight.entries.map(
    ({ slug, title, difficulty, number, learning, sourceKey, motif }) => {
      const [label, url, locator] = flight.sources[sourceKey];
      const id = 'v1-science-' + hash(['aviation', slug]).slice(0, 12);
      const { oneLine, why, example, limit } = learning;
      return {
        id,
        conceptId: id,
        title,
        difficulty,
        number,
        regionId: 'science',
        topic: '항공',
        theme: '항공',
        learning: { oneLine, why, example, limit },
        takeaway: oneLine,
        explanation: [oneLine + '.', why, example, limit].join(' '),
        evidence: [{ label, url, locator, checkedAt: flight.reviewedAt, claim: oneLine, access: 'body-read' }],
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
          reviewedBy: 'VEREUM editorial',
          reviewedAt: flight.reviewedAt,
        },
        art: { motif, brief: title + '을 담은 별빛 연구섬 항공 카드' },
      };
    },
  );
  const serials = new Set(original.map((q) => q.number));
  for (const card of flightCards) {
    assert(Number.isSafeInteger(card.number) && card.number > 0 && !serials.has(card.number), card.title);
    serials.add(card.number);
  }
  const byTitle = new Map([...original, ...flightCards].map((q) => [q.title, q]));
  assert.equal(byTitle.size, original.length + flightCards.length);
  const questions = [];
  for (const region of regions) {
    for (const grade of grades) {
      const rows = plan.regions[region][grade];
      assert.equal(rows.length, 10);
      for (const [title, prompt, hint, ...distractors] of rows) {
        const card = byTitle.get(title);
        assert(card && card.regionId === region && card.difficulty === grade, title);
        if (region === 'science')
          assert(card.topic === '항공' || astronomyTopics.has(card.topic), 'Outside space and aviation: ' + title);
        assert.equal(distractors.length, 3, title);
        assert(!prompt.includes(title) && !hint.includes(title), 'Answer in prompt/hint: ' + title);
        const choices = [title, ...distractors];
        assert.equal(new Set(choices).size, 4, title);
        const question = {
          ...card,
          prompt,
          hint,
          choices,
          correct: 0,
          quizTitle: '이 장면의 이름',
          distractorNotes: distractors.map((choice) => {
            const other = byTitle.get(choice);
            assert(other?.learning?.oneLine, 'Missing comparison: ' + choice);
            return { choice, reason: `‘${choice}’의 뜻은 ‘${other.learning.oneLine}’이에요.` };
          }),
          ...(region === 'science' ? { discoveryTheme: card.topic === '항공' ? '항공' : '우주·별' } : {}),
        };
        assert(readyForPrototype(question), title);
        questions.push(question);
      }
    }
  }
  checkCatalogChoiceFairness(questions);
  assert.equal(new Set(questions.map((q) => q.id)).size, 90);
  assert.equal(questions.filter((q) => q.discoveryTheme === '항공').length, 12);
  const bank = {
    version: plan.edition,
    baseSha256: hash(original),
    sha256: hash(questions),
    published: false,
    questions,
  };
  return { bank, flightCards };
}

export async function compileDiscoveryBank(root, original) {
  const { bank, flightCards } = await buildDiscoveryBank(root, original);
  await mkdir(new URL('content/reviewed/', root), { recursive: true });
  await mkdir(new URL('public/assets/cards/', root), { recursive: true });
  await writeFile(new URL('content/reviewed/discovery.json', root), JSON.stringify(bank, null, 2) + '\n');
  for (const card of flightCards)
    await writeFile(new URL(`public/assets/cards/${card.id}.svg`, root), illustrateCard(card));
  return { version: bank.version, active: bank.questions.length, newCardArt: flightCards.length };
}
