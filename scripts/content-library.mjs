import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { questionTitle } from '../public/question-presentation.js';
import { applyEditorialEdition } from './editorial-edition.mjs';
export { readyForPublication, readyForPrototype } from '../server/content-policy.mjs';

const regions = ['harbor', 'civic', 'science'];
export const CONTENT_VERSION = '2026-11-03.draft2-fairness';
export async function loadContentDrafts(
  root = new URL('../', import.meta.url),
  { includeEditorial = true } = {},
) {
  const register = JSON.parse(
    await readFile(new URL('content/source-register.json', root), 'utf8'),
  );
  const contexts = JSON.parse(
    await readFile(new URL('content/everyday-contexts.json', root), 'utf8'),
  );
  const directions = JSON.parse(
    await readFile(new URL('content/art-directions.json', root), 'utf8'),
  );
  const fairness = JSON.parse(
    await readFile(new URL('content/fairness-revisions.json', root), 'utf8'),
  );
  const revisions = new Map(fairness.items.map((item) => [item.id, item]));
  assert.equal(revisions.size, fairness.items.length, 'Duplicate fairness revision');
  const appliedRevisions = new Set();
  const questions = [],
    groups = [];
  for (const regionId of regions) {
    const text = await readFile(new URL(`content/drafts/${regionId}.txt`, root), 'utf8');
    let group;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('@')) {
        const [difficulty, topic, motif, family] = line.slice(1).split('|');
        group = { regionId, difficulty, topic, motif, family, facts: [] };
        groups.push(group);
      } else {
        if (!group) throw new Error('Missing group: ' + regionId);
        const [title, fact, hint, ...extra] = line.split('|');
        if (!title || !fact || !hint || extra.length) throw new Error('Invalid row: ' + line);
        group.facts.push({ title, fact, hint });
      }
    }
  }
  for (const group of groups) {
    if (group.facts.length !== 10) throw new Error('Expected 10 facts: ' + group.topic);
    for (const [index, row] of group.facts.entries()) {
      const identity = createHash('sha256')
        .update(group.regionId + '/' + row.title)
        .digest('hex')
        .slice(0, 12);
      const id = `v1-${group.regionId}-${identity}`;
      const other = [1, 3, 6].map((offset) => group.facts[(index + offset) % 10]);
      const correct = questions.length % 4;
      const recognition = group.difficulty === 'bronze';
      const choices = other.map((f) => (recognition ? f.title : f.fact));
      choices.splice(correct, 0, recognition ? row.title : row.fact);
      if (!contexts[group.topic]) throw new Error('Missing everyday context: ' + group.topic);
      const prompt = recognition
        ? `${contexts[group.topic]}\n다음 설명에 맞는 말은 무엇일까요?\n${row.fact}`
        : `${contexts[group.topic]}\n‘${row.title}’의 가장 알맞은 설명은 무엇일까요?`;
      questions.push({
        id,
        conceptId: id,
        number: questions.length + 28,
        regionId: group.regionId,
        difficulty: group.difficulty,
        title: row.title,
        quizTitle: questionTitle({ difficulty: group.difficulty, title: row.title }),
        topic: group.topic,
        prompt,
        format: 'single_choice',
        choices,
        correct,
        hint: row.hint,
        explanation: `${row.title}: ${row.fact}. ${row.hint}.`,
        takeaway: row.fact,
        everydayContext: contexts[group.topic],
        whyItMatters: row.hint + '.',
        distractorNotes: other.map((f) => ({
          choice: recognition ? f.title : f.fact,
          describes: f.title,
          reason: `이 선택지는 ‘${f.title}’에 관한 내용이에요. 이 문제의 개념과 적용 범위를 구별해요.`,
        })),
        sourceCandidates: register.families[group.family],
        evidence: [],
        review: {
          status: 'draft',
          factChecked: false,
          distractorsChecked: false,
          gradeCalibrated: false,
          learningUsefulnessChecked: false,
          reviewedBy: null,
          reviewedAt: null,
        },
        art: {
          id,
          motif: directions[group.topic].split(' ')[index],
          companion: group.motif,
          palette: group.regionId,
          composition: index,
          brief: `${row.title} — ${row.fact}. ${group.topic}의 작은 탐험 유물. 등급 색 재탕 없이 개별 주인공 소품·배경 소품·구도를 가진 벡터 시안.`,
          status: 'modular-vector-draft',
        },
        published: false,
      });
      const revision = revisions.get(id);
      if (revision) {
        const question = questions.at(-1);
        assert.equal(revision.title, row.title, 'A revision must not rename a collectible');
        assert.equal(revision.choices.length, 4);
        assert.equal(new Set(revision.choices).size, 4);
        assert(Number.isInteger(revision.correct) && revision.correct >= 0 && revision.correct < 4);
        assert.equal(revision.reasons.length, 4);
        const evidence = fairness.sources[revision.source];
        assert(evidence?.url?.startsWith('https://') && evidence.locator && evidence.checkedAt);
        for (const field of ['prompt', 'explanation']) assert(revision[field]?.trim(), field);
        Object.assign(question, {
          prompt: revision.prompt,
          choices: [...revision.choices],
          correct: revision.correct,
          explanation: revision.explanation,
          distractorNotes: revision.choices.flatMap((choice, choiceIndex) => {
            if (choiceIndex === revision.correct) return [];
            assert(revision.reasons[choiceIndex]?.trim(), 'A distractor needs a specific reason');
            return [{ choice, reason: revision.reasons[choiceIndex] }];
          }),
          evidence: [{ ...evidence }],
          fairnessReview: {
            status: 'editorial-revised',
            stage: 1,
            checkedAt: '2026-11-03',
            reviewedBy: 'Codex AI editorial review',
            scope:
              'single-answer wording and selected definition boundaries; not publication approval',
          },
        });
        appliedRevisions.add(id);
      }
    }
  }
  assert.equal(appliedRevisions.size, revisions.size, 'Unknown fairness revision ID');
  const edition = includeEditorial ? await applyEditorialEdition(root, questions) : null;
  return {
    questions: edition?.questions ?? questions,
    version: edition?.version ?? CONTENT_VERSION,
    groups,
    register,
  };
}
