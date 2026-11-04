// Offline editorial audit. Does not import the app/game, open a DB, answer an API,
// change approval flags, or fabricate human responses.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadContentDrafts } from './content-library.mjs';

const folder = 'docs/evidence/content-audit-20261103';
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const hash = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
const inputFiles = [
  'content/generated/questions.json',
  'content/drafts/harbor.txt',
  'content/drafts/civic.txt',
  'content/drafts/science.txt',
  'content/everyday-contexts.json',
  'content/source-register.json',
  'scripts/content-library.mjs',
  'public/exploration-ui.js',
  'design/content-studio/studio.js',
];
const before = Object.fromEntries(
  await Promise.all(inputFiles.map(async (p) => [p, await hash(p)])),
);
const source = await json('content/generated/questions.json');
const { questions, groups } = await loadContentDrafts();
assert.deepEqual(source.questions, questions);
const ratings = await json('content/audit-20261103/editorial-ratings.json');
assert.equal(
  source.version,
  ratings.sourceVersion,
  'Re-review editorial ratings for a new content version',
);
assert.equal(
  before['content/generated/questions.json'],
  ratings.sourceSha256,
  'Changed questions require a new AI/editor review; do not silently reuse old ratings',
);
const { profiles } = await json('content/audit-20261103/personas.json');
const { items: notes } = await json('content/audit-20261103/item-findings.json');
assert.equal(questions.length, 900);
assert.equal(groups.length, 90);
assert.equal(ratings.rows.length, 90);
assert.equal(profiles.length, 10);
const ratingsByTopic = new Map(ratings.rows.map((r) => [r[0], r]));
assert.equal(ratingsByTopic.size, 90);
for (const row of ratings.rows)
  for (const scores of row.slice(1, 4))
    assert.match(scores, /^[1-5]{10}$/, row[0] + ' needs ten item-level ratings');
const qByTitle = new Map(questions.map((q) => [q.title, q]));
assert.equal(qByTitle.size, 900);
for (const note of notes) assert(qByTitle.has(note.title), note.title);
const notesByTitle = new Map(notes.map((n) => [n.title, n]));
const category = (score) => (score <= 2 ? '낮음' : score === 3 ? '중간' : '높음');
const count = (rows, key) =>
  Object.fromEntries(
    [...new Set(rows.map((r) => r[key]))].map((value) => [
      value,
      rows.filter((r) => r[key] === value).length,
    ]),
  );
const clamp = (n) => Math.min(5, Math.max(1, n));
const gradeByDemand = (n) => (n <= 2 ? 'bronze' : n === 3 ? 'silver' : 'gold');
function bigrams(text) {
  const clean = text.toLowerCase().replace(/[^가-힣a-z0-9]/g, '');
  return new Set(
    Array.from({ length: Math.max(0, clean.length - 1) }, (_, i) => clean.slice(i, i + 2)),
  );
}
function lexicalProbe(q, withHint = false) {
  const cues = bigrams(q.title + (withHint ? q.hint : ''));
  const scores = q.choices.map((choice) => {
    const grams = bigrams(choice);
    return [...cues].filter((g) => grams.has(g)).length;
  });
  const best = Math.max(...scores);
  const indices = scores.flatMap((s, i) => (s === best ? [i] : []));
  return {
    unique: best > 0 && indices.length === 1,
    correct: best > 0 && indices.length === 1 && indices[0] === q.correct,
    selected: best > 0 && indices.length === 1 ? indices[0] : null,
  };
}
const reviewed = [];
for (const group of groups) {
  const row = ratingsByTopic.get(group.topic);
  assert(row, group.topic);
  for (const [index, fact] of group.facts.entries()) {
    const q = qByTitle.get(fact.title);
    assert(q);
    const knowledgeDemand = Number(row[1][index]),
      usefulness = Number(row[2][index]),
      curiosity = Number(row[3][index]);
    const titleGivesAnswer = q.title === q.choices[q.correct];
    const recycledExplanation = q.explanation === `${q.title}: ${q.takeaway}. ${q.hint}.`;
    const note = notesByTitle.get(q.title);
    const recommendedGrade = gradeByDemand(knowledgeDemand);
    reviewed.push({
      id: q.id,
      title: q.title,
      region: q.regionId,
      grade: q.difficulty,
      topic: q.topic,
      family: group.family,
      knowledgeDemand,
      usefulness,
      curiosity,
      ratingsType: 'single-AI ordinal editorial judgment; not observed user metrics',
      titleGivesAnswer,
      explanationRepeatsFactAndHint: recycledExplanation,
      definitionRecallOnly: /다음 설명에 맞는 말|가장 알맞은 설명/.test(q.prompt),
      evidenceVerified: q.review.factChecked && q.evidence.length > 0,
      visibleReadingCharacters: q.prompt.length + q.choices.reduce((n, c) => n + c.length, 0),
      proposedGrade: recommendedGrade,
      gradeReconsider: q.difficulty !== recommendedGrade,
      priority:
        note?.severity === 'P1'
          ? 'P1'
          : titleGivesAnswer
            ? 'P1-integration'
            : note?.severity === 'P2'
              ? 'P2'
              : q.difficulty !== recommendedGrade
                ? 'P2-grade'
                : note?.severity === 'P3'
                  ? 'P3'
                  : 'P2-explanation',
      finding: note?.kind ?? 'shared-template',
      specificNote: note?.note ?? '',
      nextEdit:
        note?.action ??
        '구체적인 한 장면과 정답·힌트에 없던 설명을 추가하고 근거/보기/난도를 검수한다.',
      topicReview: row[4],
      beforeHintProbe: lexicalProbe(q),
      afterHintProbe: lexicalProbe(q, true),
    });
  }
}
assert.equal(new Set(reviewed.map((r) => r.id)).size, 900);
const matrix = [];
for (const row of reviewed)
  for (const profile of profiles) {
    const familiarity = profile.familyKnowledge[row.family] ?? profile.knowledge[row.region];
    assert(Number.isInteger(familiarity) && familiarity >= 0 && familiarity <= 4);
    const difference = row.knowledgeDemand - familiarity;
    const challenge =
      difference <= 0
        ? '익숙할 가능성 가정'
        : difference === 1
          ? '새 개념 접근 후보'
          : '추가 안내 필요 가정';
    const useful = clamp(row.usefulness + (profile.needs.includes(row.family) ? 1 : 0));
    const interesting = clamp(
      row.curiosity + (profile.interests.includes(row.family) ? 1 : 0) - (difference < 0 ? 1 : 0),
    );
    matrix.push({
      questionId: row.id,
      title: row.title,
      personaId: profile.id,
      persona: profile.name,
      basis:
        'rule projection from explicit profile assumptions + single-AI item ratings; no user answers',
      assumedFamiliarity: familiarity,
      contentDemand: row.knowledgeDemand,
      challenge,
      usefulnessHypothesis: category(useful),
      curiosityHypothesis: category(interesting),
      shortReadingBurden:
        profile.readingTolerance === 'short' && row.visibleReadingCharacters > 210,
      currentTitleShortcut: row.titleGivesAnswer,
      learningGain: 'not measured; explanation expansion and real user verification needed',
    });
  }
assert.equal(matrix.length, 9000);
assert.equal(new Set(matrix.map((r) => r.questionId + '/' + r.personaId)).size, 9000);
for (const q of questions) assert.equal(matrix.filter((r) => r.questionId === q.id).length, 10);
const personaSummaries = profiles.map((profile) => {
  const rows = matrix.filter((r) => r.personaId === profile.id);
  return {
    id: profile.id,
    name: profile.name,
    assumption: profile.assumption,
    focus: profile.focus,
    modelOnly: true,
    challengeCounts: count(rows, 'challenge'),
    highUsefulnessCandidates: rows.filter((r) => r.usefulnessHypothesis === '높음').length,
    highCuriosityCandidates: rows.filter((r) => r.curiosityHypothesis === '높음').length,
    readingBurdenCandidates: rows.filter((r) => r.shortReadingBurden).length,
  };
});
const gradeSummary = ['bronze', 'silver', 'gold'].map((grade) => {
  const rows = reviewed.filter((r) => r.grade === grade);
  return {
    grade,
    count: rows.length,
    editorDemandHistogram: count(rows, 'knowledgeDemand'),
    proposedGradeCounts: count(rows, 'proposedGrade'),
    gradeReconsider: rows.filter((r) => r.gradeReconsider).length,
  };
});
const semanticPairs = [
  ['최고금리 조건', '우대금리'],
  ['냉동과 살균의 차이', '냉동'],
  ['풍화와 침식의 차이', '풍화'],
  ['풍화와 침식의 차이', '침식'],
  ['백업과 동기화', '백업'],
  ['공기청정과 환기의 차이', '환기'],
  ['개봉후 보관조건', '소비기한'],
].map(([a, b]) => ({
  first: { id: qByTitle.get(a).id, title: a },
  second: { id: qByTitle.get(b).id, title: b },
  status: 'editorial near-overlap candidate; not proven semantic identity',
  action: '각 카드의 새 학습 목표를 구별하거나 합칠지 편집 검토',
}));
const summary = {
  date: '2026-11-03',
  sourceVersion: source.version,
  sourceSha256: before['content/generated/questions.json'],
  method:
    'one AI editorial review of 900 item texts + deterministic structural checks + 10 assumed persona projections',
  humanParticipants: 0,
  independentAIAgents: 0,
  actualQuizSubmissions: 0,
  editorialItems: 900,
  personaViewRows: 9000,
  gradeSummary,
  observedStructure: {
    titleEqualsCorrectChoice: reviewed.filter((r) => r.titleGivesAnswer).length,
    definitionRecallPrompts: reviewed.filter((r) => r.definitionRecallOnly).length,
    repeatedFactHintExplanation: reviewed.filter((r) => r.explanationRepeatsFactAndHint).length,
    distinctGroupContexts: new Set(questions.map((q) => q.everydayContext)).size,
    unverifiedEvidence: reviewed.filter((r) => !r.evidenceVerified).length,
  },
  editorial: {
    explicitItemNotes: notes.length,
    priorityP1Items: notes.filter((n) => n.severity === 'P1').length,
    choiceOverlapItems: notes.filter((n) => n.kind === 'choice-overlap').length,
    nearOverlapPairs: semanticPairs.length,
    gradeReconsider: reviewed.filter((r) => r.gradeReconsider).length,
    highUsefulnessAndCuriositySeeds: reviewed.filter((r) => r.usefulness >= 4 && r.curiosity >= 4)
      .length,
  },
  lexicalProbe: {
    notice:
      'deterministic text overlap only, not human performance or validity proof; ties unresolved',
    withoutHint: {
      unique: reviewed.filter((r) => r.beforeHintProbe.unique).length,
      correctAmongUnique: reviewed.filter((r) => r.beforeHintProbe.correct).length,
    },
    withHint: {
      unique: reviewed.filter((r) => r.afterHintProbe.unique).length,
      correctAmongUnique: reviewed.filter((r) => r.afterHintProbe.correct).length,
    },
  },
  limitations: [
    'not factual approval',
    'not empirical grade calibration',
    'no observed usefulness/interest/retention/payment',
    'no 9000 gameplay trials',
    'subjective ordinal ratings and assumed profiles; no confidence intervals or probability claims',
  ],
};
await mkdir(folder, { recursive: true });
const save = async (name, value) =>
  writeFile(`${folder}/${name}`, JSON.stringify(value, null, 2) + '\n');
await save('summary.json', summary);
await save('item-review.json', reviewed);
await save('persona-matrix.json', matrix);
await save('persona-summary.json', personaSummaries);
await save('semantic-overlap-candidates.json', semanticPairs);
const cell = (v) =>
  '"' + String(typeof v === 'object' ? JSON.stringify(v) : (v ?? '')).replaceAll('"', '""') + '"';
async function csv(name, rows, fields) {
  await writeFile(
    `${folder}/${name}`,
    '\ufeff' +
      [
        fields.map(cell).join(','),
        ...rows.map((row) => fields.map((f) => cell(row[f])).join(',')),
      ].join('\r\n'),
  );
}
await csv('900-item-review.csv', reviewed, [
  'id',
  'title',
  'region',
  'grade',
  'topic',
  'knowledgeDemand',
  'usefulness',
  'curiosity',
  'proposedGrade',
  'gradeReconsider',
  'priority',
  'titleGivesAnswer',
  'visibleReadingCharacters',
  'finding',
  'specificNote',
  'nextEdit',
  'topicReview',
]);
await csv('9000-persona-views.csv', matrix, [
  'questionId',
  'title',
  'personaId',
  'persona',
  'assumedFamiliarity',
  'contentDemand',
  'challenge',
  'usefulnessHypothesis',
  'curiosityHypothesis',
  'shortReadingBurden',
  'currentTitleShortcut',
  'basis',
  'learningGain',
]);
const seeds = notes
  .filter((n) => n.severity === 'seed')
  .map((n) => ({ ...reviewed.find((r) => r.title === n.title), suggestion: n.action }));
await csv('priority-seeds.csv', seeds, [
  'id',
  'title',
  'region',
  'grade',
  'knowledgeDemand',
  'usefulness',
  'curiosity',
  'suggestion',
]);
const after = Object.fromEntries(
  await Promise.all(inputFiles.map(async (p) => [p, await hash(p)])),
);
assert.deepEqual(after, before, 'Audit must not modify its source or product renderer');
const evaluationInputHashes = Object.fromEntries(
  await Promise.all(
    ['editorial-ratings.json', 'personas.json', 'item-findings.json'].map(async (name) => [
      name,
      await hash('content/audit-20261103/' + name),
    ]),
  ),
);
await save('input-manifest.json', {
  date: '2026-11-03',
  inputs: before,
  evaluationInputHashes,
  sourceAndRenderFilesUnchanged: true,
  productionDatabaseOpened: false,
  learnerAPICalled: false,
});
console.log(JSON.stringify(summary, null, 2));
