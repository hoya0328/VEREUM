import assert from 'node:assert/strict';

const normalizeTitle = (text) => text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');

export function checkCatalogChoiceFairness(questions) {
  const titles = new Map(questions.map((q) => [normalizeTitle(q.title), q]));
  assert.equal(titles.size, questions.length, 'Public titles must be distinct after normalization');
  let nameQuestions = 0;
  for (const question of questions) {
    const choices = question.choices.map(normalizeTitle);
    const matches = choices.map((choice) => titles.get(choice)).filter(Boolean);
    if (!matches.length) {
      const title = normalizeTitle(question.title);
      const namedChoices = choices.filter((choice) => choice.includes(title));
      if (namedChoices.length === 1 && !normalizeTitle(question.prompt).includes(title))
        assert.notEqual(
          namedChoices[0],
          choices[question.correct],
          `Only the correct description contains the previously unmentioned card title: ${question.id}`,
        );
      continue;
    }
    assert.equal(
      matches.length,
      question.choices.length,
      `Catalog titles must match every option or none: ${question.id}`,
    );
    assert(
      matches.every(
        (card) => card.regionId === question.regionId && card.difficulty === question.difficulty,
      ),
      `All catalog options must share the question's island and difficulty: ${question.id}`,
    );
    assert.equal(new Set(matches).size, choices.length, `Catalog choices must be distinct: ${question.id}`);
    nameQuestions++;
  }
  return { nameQuestions, descriptiveQuestions: questions.length - nameQuestions };
}
