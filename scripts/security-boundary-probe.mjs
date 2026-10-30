import { createApp } from '../server.mjs';
import assert from 'node:assert/strict';

// Tests the repaired legacy-economy boundary in disposable memory only.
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
  assert.equal(before.lives.available,0);
  const routes={};
  for(const path of ['/api/sessions','/api/discovery','/api/reviews','/api/retries']) {
    const result=await post(path,{regionId:'harbor',difficulty:'gold',points:999,lives:999,isAdmin:true});
    routes[path]=result.status;
    assert.equal(result.status,410,path);assert.equal(result.body.error.code,'LEGACY_CREATION_DISABLED');
  }
  const after = game.explorationState(id);
  assert.equal(after.player.points,before.player.points);assert.equal(after.lives.available,0);
  assert.equal(game.one('SELECT count(*) AS n FROM sessions').n,0);
  console.log(JSON.stringify({ status:'PASS',node:process.version,check:'all-legacy-creation-blocked-at-zero-lives',environment:'disposable in-memory HTTP fixture',routes,livesBefore:before.lives.available,livesAfter:after.lives.available,pointsGained:after.player.points-before.player.points },null,2));
} finally {
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
}
