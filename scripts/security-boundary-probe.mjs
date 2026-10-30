import { createApp } from '../server.mjs';

// Reproduces the remaining legacy-economy boundary in disposable memory only.
const { server, game } = await createApp({ database: ':memory:' });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
try {
  const boot = await fetch(base + '/api/explore/state');
  const cookie = boot.headers.get('set-cookie').split(';')[0];
  const id = game.identify(cookie.split('=')[1]);
  const post = async (path, body) => {
    const response = await fetch(base + path, { method: 'POST', headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  await post('/api/avatar', { variant: 'male' });
  for (let index = 0; index < 3; index++) {
    const e = (await post('/api/explore/nodes', { regionId: 'harbor', difficulty: 'bronze', nodeId: 0 })).body;
    const q = JSON.parse(game.encounter(id, e.id).question_json);
    await post('/api/explore/encounters/' + e.id + '/answer', { sequence: 0, choice: (q.correct + 1) % 4 });
    await post('/api/explore/encounters/' + e.id + '/reveal', {});
  }
  const before = game.explorationState(id);
  const legacy = await post('/api/sessions', { regionId: 'harbor' });
  if (legacy.status === 200) {
    const q = JSON.parse(game.session(id, legacy.body.id).items_json)[0].question;
    await post('/api/sessions/' + legacy.body.id + '/answer', { step: 0, answer: q.format === 'short_answer' ? q.acceptedAnswers[0] : q.correct });
    await post('/api/sessions/' + legacy.body.id + '/ack', { step: 0 });
  }
  const after = game.explorationState(id);
  const failed = before.lives.available === 0 && after.player.points > before.player.points;
  console.log(JSON.stringify({ status: failed ? 'FAIL' : 'PASS', check: 'legacy-new-lesson-at-zero-exploration-lives', environment: 'disposable in-memory HTTP fixture', legacyStartStatus: legacy.status, livesBefore: before.lives.available, livesAfter: after.lives.available, pointsGained: after.player.points - before.player.points }, null, 2));
  if (failed) process.exitCode = 1;
} finally {
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
}
