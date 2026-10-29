import { access, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { concepts, regions, catalog } from '../server/content.mjs';
import { questions, groups, difficulties, isCorrect } from '../server/question-bank.mjs';
for (const file of ['server.mjs','server/game.mjs','server/content.mjs','server/question-bank.mjs','public/app.js','public/adventure-ui.js','scripts/check.mjs','tests/game.test.mjs']) {
  const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  assert.equal(check.status, 0, `${file}: ${check.stderr}`);
}
assert.equal(questions.length,54); assert.equal(groups.length,18);
assert.equal(new Set(questions.map(q=>q.id)).size,54);
assert.deepEqual(difficulties.map(d=>d.id),['bronze','silver','gold']);
for (const group of groups) assert.equal(group.questions.length,3);
for (const q of questions) {
  assert(['ox','single_choice','short_answer'].includes(q.format));
  assert(difficulties.some(d=>d.id===q.difficulty));
  assert(concepts.some(c=>c.id===q.conceptId));
  assert(q.explanation && new URL(q.source.url).protocol==='https:');
  if(q.format==='short_answer') assert(isCorrect(q,q.acceptedAnswers[0]));
  else assert(isCorrect(q,q.correct));
}
for (const config of ['package.json','VEREUM.code-workspace','.vscode/settings.json']) JSON.parse(await readFile(config,'utf8'));
assert.equal(new Set(concepts.map(c=>c.id)).size, 9);
assert.equal(concepts.length, 9);
for (const c of concepts) {
  assert(regions.some(r=>r.id===c.regionId)); assert.equal(c.questions.length, 3);
  assert(c.source.checkedAt && new URL(c.source.url).protocol === 'https:');
  for(const q of c.questions) { assert.equal(q.choices.length,2); assert(q.correct>=0 && q.correct<q.choices.length); }
}
for (const asset of ['village.webp','male-base.webp','female-base.webp','male-ocean.webp','female-ocean.webp',...regions.map(r=>`${r.id}.webp`),'star-badge.svg']) await access(`public/assets/${asset}`);
assert.equal(catalog.length, 2);
const publicFiles = await readdir('public'); assert(!publicFiles.some(f=>f.startsWith('.env')||f.endsWith('.sqlite')));
console.log('Syntax, configuration, 9 concepts / 54 graded questions + 27 legacy practice questions, and runtime assets: OK');
