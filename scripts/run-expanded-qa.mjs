// Ten deterministic QA behaviors, not ten people's knowledge or interest responses.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { ExplorationGame } from '../server/exploration.mjs';
import {
  defaultExplorationCatalog,
  reviewedExplorationCatalog,
  createExplorationCatalog,
} from '../server/exploration-catalog.mjs';
import { explorationCards, EXPLORE_RULES } from '../server/exploration-bank.mjs';
import { DAY } from '../server/content.mjs';
import { loadContentDrafts } from './content-library.mjs';

const draftFixture = process.argv.includes('--draft-fixture');
const discovery = process.argv.includes('--discovery');
// --only=QA01,QA02: 나눠서 동시에 돌릴 때 이 유형만 실행해요. 없으면 열 가지 모두.
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
assert(!(draftFixture && discovery));
let catalog = discovery ? defaultExplorationCatalog : reviewedExplorationCatalog;
if (draftFixture) {
  const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
  catalog = createExplorationCatalog(
    questions.map((q) => ({
      ...q,
      summary: q.takeaway,
      source: {
        label: 'synthetic QA fixture',
        url: 'https://example.org/source',
        checkedAt: '2026-11-04',
      },
    })),
    explorationCards,
  );
}
const total = discovery ? catalog.active.length : 900;
const activeRegions = [...new Set(catalog.active.map((question) => question.regionId))];
const gradeCount = (regionId, difficulty) =>
  catalog.active.filter((question) => question.regionId === regionId && question.difficulty === difficulty).length;
assert.equal(catalog.active.length, total, 'Compile the source-checked bank before final QA');
const patterns = [
  ['QA01', '첫 정답', 'correct'],
  ['QA02', '첫 오답 후 보호 힌트 정답', 'hint'],
  ['QA03', '두 오답 뒤 회복 정답', 'lost-recovery'],
  ['QA04', '무료 해설 뒤 회복 정답', 'reveal-recovery'],
  ['QA05', '미제출 이탈 뒤 비공개 식별자로 재개', 'abandon'],
  ['QA06', '정답·확인 중복 전송', 'duplicate'],
  ['QA07', '힌트 상태 재조회·보기 순서 유지', 'refresh'],
  ['QA08', '열린 문제 중 난도 변경·일일 배정 유지', 'settings'],
  ['QA09', '같은 오답 반복 거부', 'repeat-wrong'],
  ['QA10', '0라이프의 마지막 보호 기회·새 진입 차단', 'zero-life'],
];
const results = [],
  started = performance.now();
assert((only ?? []).every((id) => patterns.some(([profile]) => profile === id)), 'Unknown --only profile');
for (const [index, [profile, name, pattern]] of patterns.entries()) {
  if (only && !only.includes(profile)) continue;
  let time = Date.parse('2026-11-04T03:00:00Z'),
    dayAdvances = 0,
    submissions = 0,
    wrongAnswers = 0,
    blocks = 0;
  const game = new ExplorationGame(
    ':memory:',
    () => time,
    () => 0,
    catalog,
  );
  try {
    const token = createHash('sha256')
      .update('VEREUM expanded synthetic QA ' + profile)
      .digest('hex');
    const id = game.identify(token);
    game.setAvatar(id, index % 2 ? 'female' : 'male');
    const seen = new Set();
    function nextDay() {
      time += DAY;
      dayAdvances++;
      assert.equal(game.lives(id).available, 3);
    }
    function openLife() {
      if (!game.lives(id).available) {
        assert.throws(() => game.openNode(id, 'harbor', 'bronze', 0), { code: 'NO_LIVES' });
        blocks++;
        nextDay();
      }
    }
    function original(e) {
      return JSON.parse(game.encounter(id, e.id).question_json);
    }
    function answer(e, choice) {
      submissions++;
      return game.answerEncounter(id, e.id, e.sequence, choice);
    }
    function win(e) {
      return answer(e, original(e).correct);
    }
    function miss(e) {
      wrongAnswers++;
      const right = original(e).correct;
      return answer(
        e,
        e.choices.map((_, i) => i).find((i) => i !== right && !e.answers.includes(i)),
      );
    }
    function recover(e) {
      if (game.lives(id).available) {
        assert.throws(() => game.reopen(id, e.card.id), { code: 'COOLDOWN' });
        blocks++;
        time += EXPLORE_RULES.cooldownMs;
      } else nextDay();
      return game.reopen(id, e.card.id);
    }
    for (const region of activeRegions)
      for (const difficulty of ['bronze', 'silver', 'gold'])
        for (let slot = 0; slot < gradeCount(region, difficulty); slot++) {
          openLife();
          const node = { bronze: 0, silver: 2, gold: 4 }[difficulty];
          let e =
            seen.size === 0 ? game.openDaily(id) : game.openNode(id, region, difficulty, node);
          const q = original(e);
          assert.equal(q.regionId, region);
          assert.equal(q.difficulty, difficulty);
          assert(!seen.has(q.id));
          seen.add(q.id);
          assert.equal('correct' in e, false);
          assert.equal('explanation' in e, false);
          assert.match(e.card.id, /^pending-/);
          if (pattern === 'correct') e = win(e);
          else if (pattern === 'lost-recovery') {
            e = miss(e);
            e = miss(e);
            assert.equal(e.phase, 'lost');
            e = win(recover(e));
          } else if (pattern === 'reveal-recovery') {
            e = miss(e);
            e = game.revealEncounter(id, e.id);
            assert.equal(e.phase, 'revealed');
            e = win(recover(e));
          } else if (pattern === 'abandon') {
            game.abandonEncounter(id, e.id);
            const queue = game.recoveryList(id).find((row) => row.recoveryEncounterId === e.id);
            assert(queue);
            assert.notEqual(queue.id, q.id);
            e = win(game.reopenPending(id, e.id));
          } else if (pattern === 'duplicate') {
            e = win(e);
            const points = game.player(id).points;
            game.answerEncounter(id, e.id, 0, original(e).correct);
            assert.equal(game.player(id).points, points);
            game.acknowledgeEncounter(id, e.id);
            game.acknowledgeEncounter(id, e.id);
            assert.equal(game.player(id).points, points);
          } else if (pattern === 'settings') {
            game.configure(id, difficulty === 'gold' ? 'bronze' : 'gold');
            assert.equal(game.openDaily(id).id, e.id);
            e = win(e);
          } else {
            e = miss(e);
            assert.equal(e.phase, 'hint');
            assert.equal('correct' in e, false);
            assert.equal('learning' in e, false);
            const lives = game.lives(id).available;
            if (pattern === 'refresh') {
              const resumed = game.presentEncounter(game.encounter(id, e.id));
              assert.deepEqual(resumed.choices, e.choices);
              assert.deepEqual(resumed.answers, e.answers);
              e = resumed;
            }
            if (pattern === 'repeat-wrong')
              assert.throws(() => game.answerEncounter(id, e.id, e.sequence, e.answers[0]), {
                code: 'REJECTED_CHOICE',
              });
            if (pattern === 'zero-life' && lives === 0) {
              assert.equal(game.openNode(id, region, difficulty, node).id, e.id);
              assert.equal(game.presentEncounter(game.encounter(id, e.id)).phase, 'hint');
            }
            e = win(e);
            assert.equal(game.lives(id).available, lives);
          }
          assert.equal(e.phase, 'won');
          assert.equal(e.card.id, q.id);
          assert.equal(e.card.title, q.title);
          game.acknowledgeEncounter(id, e.id);
        }
    const state = game.explorationState(id);
    assert.equal(seen.size, total);
    assert.equal(state.cards.length, total);
    assert.equal(state.archiveCards.length, 0);
    assert.equal(state.player.points, (EXPLORE_RULES.learningPoints + EXPLORE_RULES.cardBonus) * total);
    assert.equal(state.player.xp, EXPLORE_RULES.xp * total);
    assert(
      state.regions.filter((region) => activeRegions.includes(region.id)).every(
        (region) =>
          region.total === catalog.active.filter((question) => question.regionId === region.id).length &&
          region.owned === region.total &&
          region.grades.every((grade) => grade.total === gradeCount(region.id, grade.id) && grade.owned === grade.total),
      ),
    );
    if (!game.lives(id).available) nextDay();
    assert.throws(() => game.openNode(id, 'harbor', 'bronze', 0), { code: 'NO_FRESH' });
    nextDay();
    assert.throws(() => game.openDaily(id), { code: 'NO_DISCOVERY' });
    results.push({
      profile,
      name,
      uniqueQuestions: seen.size,
      submissions,
      wrongAnswers,
      expectedBlocks: blocks,
      virtualDayAdvances: dayAdvances,
      cards: state.cards.length,
      points: state.player.points,
      xp: state.player.xp,
      status: 'PASS',
    });
    console.log(JSON.stringify(results.at(-1)));
  } finally {
    game.close();
  }
}
const sourceSha256 = draftFixture
  ? null
  : createHash('sha256')
      .update(await readFile(discovery ? 'content/reviewed/discovery.json' : 'content/reviewed/bank.json'))
      .digest('hex');
const report = {
  ...(draftFixture ? {} : { contentEdition: catalog.edition }),
  method:
    'deterministic trusted server-engine QA with 10 isolated synthetic in-memory players; no independent knowledge responses',
  humanParticipants: 0,
  contentInterestMeasured: false,
  empiricalDifficultyMeasured: false,
  retentionMeasured: false,
  productionDatabaseOpened: false,
  bankMode: draftFixture ? 'unreviewed-draft-test-fixture' : 'local-prototype-editorial',
  sourceSha256,
  uniqueQuestionProfilePairs: total * results.length,
  elapsedMs: Math.round(performance.now() - started),
  results,
};
const folder = draftFixture ? '.tmp/expanded-qa-draft' : discovery ? '.tmp/expanded-qa-discovery' : '.tmp/expanded-qa-editorial';
const output = `${folder}/${report.uniqueQuestionProfilePairs}${only ? '-' + only.join('-') : ''}-engine-cases.json`;
await mkdir(folder, { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(
  JSON.stringify({
    status: 'PASS',
    pairs: report.uniqueQuestionProfilePairs,
    elapsedMs: report.elapsedMs,
    output,
  }),
);
