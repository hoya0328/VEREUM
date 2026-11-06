// Reproducible content diagnostics. These are flags, not learner scores.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadContentDrafts, readyForPrototype } from './content-library.mjs';
import { questionTitle } from '../public/question-presentation.js';
import { checkCatalogChoiceFairness } from './catalog-choice-fairness.mjs';

const { questions, version } = await loadContentDrafts();
assert.equal(questions.length, 900);
assert(questions.every(readyForPrototype), 'Source-checked edition required');
const normalize = (value) => value.replace(/[\s\p{P}]/gu, '').toLocaleLowerCase('ko-KR');
function duplicates(field) {
  const groups = new Map();
  for (const question of questions) {
    const value = normalize(field(question));
    groups.set(value, [...(groups.get(value) ?? []), question.id]);
  }
  return [...groups.values()].filter((ids) => ids.length > 1);
}
const rows = questions.map((question) => {
  const answer = question.choices[question.correct];
  const wrong = question.choices.filter((_, index) => index !== question.correct);
  const answerLength = answer.length;
  return {
    id: question.id,
    title: question.title,
    regionId: question.regionId,
    difficulty: question.difficulty,
    sourceMatchedByEditor: question.review.factChecked,
    fourLearningParts: ['oneLine', 'why', 'example', 'limit'].every((key) =>
      question.learning[key].trim(),
    ),
    hasThreeSpecificDistractorReasons: question.distractorNotes.length === 3,
    headingEqualsAnswer: normalize(questionTitle(question)) === normalize(answer),
    promptContainsExactAnswer:
      answerLength > 0 && normalize(question.prompt).includes(normalize(answer)),
    hintContainsExactAnswer:
      answerLength > 0 && normalize(question.hint).includes(normalize(answer)),
    correctChoiceLengthCue:
      answerLength >= 20 && wrong.every((choice) => answerLength >= choice.length * 1.8),
    absoluteDistractorCount: wrong.filter((choice) =>
      /무조건|언제나|항상|절대|예외 없이/.test(choice),
    ).length,
    promptCharacters: question.prompt.length,
    choiceCharacters: question.choices.reduce((sum, choice) => sum + choice.length, 0),
    explanationCharacters: Object.values(question.learning).join('').length,
    sourceCount: question.evidence.length,
    standardSample: question.standardSample === true,
  };
});
assert(rows.every((row) => !row.headingEqualsAnswer && row.fourLearningParts));
const summary = {
  date: version.split('.')[0],
  version,
  catalogChoiceFairness: checkCatalogChoiceFairness(questions),
  sourceSha256: createHash('sha256')
    .update(await readFile('content/reviewed/bank.json'))
    .digest('hex'),
  method:
    '900 item-level structural diagnostics on the new edition; AI editorial flags, not observed human responses or semantic proof',
  humanParticipants: 0,
  empiricalDifficultyMeasured: false,
  interestMeasured: false,
  questions: rows.length,
  standards: rows.filter((row) => row.standardSample).length,
  factCheckedByAiEditor: rows.filter((row) => row.sourceMatchedByEditor).length,
  uniquePrimaryUrls: new Set(
    questions.flatMap((question) => question.evidence.map((entry) => entry.url)),
  ).size,
  headingAnswerLeaks: rows.filter((row) => row.headingEqualsAnswer).length,
  learningPartsComplete: rows.filter((row) => row.fourLearningParts).length,
  repeatedPromptGroups: duplicates((question) => question.prompt),
  repeatedTakeawayGroups: duplicates((question) => question.takeaway),
  repeatedExampleGroups: duplicates((question) => question.learning.example),
  flags: {
    exactAnswerInPrompt: rows.filter((row) => row.promptContainsExactAnswer).map((row) => row.id),
    exactAnswerInHint: rows.filter((row) => row.hintContainsExactAnswer).map((row) => row.id),
    correctChoiceLengthCue: rows.filter((row) => row.correctChoiceLengthCue).map((row) => row.id),
    absoluteDistractors: rows.filter((row) => row.absoluteDistractorCount).map((row) => row.id),
    longQuestion: rows
      .filter((row) => row.promptCharacters + row.choiceCharacters > 260)
      .map((row) => row.id),
  },
  warning:
    'An exact-answer hint can be intentional support; long choices/absolute words require context review, not automatic deletion. Editorial approval is not real-user difficulty calibration.',
};
const folder = '.tmp/editorial-audit';
await mkdir(folder, { recursive: true });
await writeFile(folder + '/content-diagnostics.json', JSON.stringify(summary, null, 2) + '\n');
const keys = Object.keys(rows[0]),
  cell = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
await writeFile(
  folder + '/900-item-diagnostics.csv',
  '\ufeff' +
    [
      keys.map(cell).join(','),
      ...rows.map((row) => keys.map((key) => cell(row[key])).join(',')),
    ].join('\r\n') +
    '\r\n',
);
console.log(
  JSON.stringify({
    questions: 900,
    standards: summary.standards,
    headingAnswerLeaks: summary.headingAnswerLeaks,
    sourceChecked: summary.factCheckedByAiEditor,
    catalogChoiceFairness: summary.catalogChoiceFairness,
    flagCounts: Object.fromEntries(
      Object.entries(summary.flags).map(([key, ids]) => [key, ids.length]),
    ),
  }),
);
