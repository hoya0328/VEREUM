import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function applyEditorialEdition(root, baseQuestions) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(new URL('content/editorial/manifest.json', root), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  assert.equal(manifest.mode, 'local-prototype-editorial');
  const edited = [];
  for (const region of ['harbor', 'civic', 'science']) {
    const data = JSON.parse(
      await readFile(new URL(`content/editorial/${region}.json`, root), 'utf8'),
    );
    assert.equal(data.region, region);
    assert.equal(data.questions.length, 300);
    edited.push(...data.questions);
  }
  const byId = new Map(edited.map((question) => [question.id, question]));
  assert.equal(byId.size, 900);
  assert.equal(baseQuestions.length, 900);
  const fields = [
    'prompt',
    'choices',
    'correct',
    'hint',
    'takeaway',
    'learning',
    'explanation',
    'distractorNotes',
    'evidence',
    'review',
    'standardSample',
    'editorNote',
    'prototypeEnabled',
  ];
  const questions = baseQuestions.map((original) => {
    const edit = byId.get(original.id);
    assert(edit, 'Unknown/missing editorial ID ' + original.id);
    for (const field of ['id', 'title', 'regionId', 'difficulty'])
      assert.equal(edit[field], original[field], field + ' must remain stable');
    const overrides = Object.fromEntries(
      fields.filter((field) => edit[field] !== undefined).map((field) => [field, edit[field]]),
    );
    return {
      ...original,
      ...overrides,
      published: false,
      art: {
        ...original.art,
        brief: `${original.title} — ${edit.takeaway}. ${original.art.motif} 중심의 기존 고유 카드 시안.`,
      },
    };
  });
  return { version: manifest.version, questions };
}
