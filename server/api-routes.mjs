import { GameError } from './game.mjs';
import * as accounts from './accounts.mjs';

const ACCOUNT_ACTIONS = {
  '/api/account/signup': accounts.signUp,
  '/api/account/login': accounts.logIn,
  '/api/account/password': accounts.changePassword,
  '/api/account/reset': accounts.resetPassword,
  '/api/account/delete': accounts.deleteAccount,
};

// Both transports use the same ownership and learning dispatch.
// session: 새 로그인 토큰(문자열) 또는 쿠키 지우기(null). 없으면 쿠키는 그대로예요.
export function dispatchApi({ game, id, token, method, path, body = {} }) {
  if (method === 'POST' && path === '/api/account/logout') return accounts.logOut(game, id, token);
  if (method === 'POST' && Object.hasOwn(ACCOUNT_ACTIONS, path))
    return ACCOUNT_ACTIONS[path](game, id, body);
  const req = { method };
  const headers = {};
  let value;
  if (req.method === 'GET' && path === '/api/account') value = accounts.accountStatus(game, id);
  else if (req.method === 'POST' && path === '/api/records/key') value = game.issueRecordKey(id, body);
  else if (req.method === 'GET' && path === '/api/edition/home') value = game.editionHome(id);
  else if (req.method === 'GET' && path === '/api/edition/shelf') value = game.editionShelf(id);
  else if (req.method === 'POST' && path === '/api/edition/daily') value = game.editionDaily(id);
  else if (req.method === 'POST' && path === '/api/edition/rounds')
    value = game.editionRound(id, body.regionId ?? null, { missed: body.missed === true });
  else if (req.method === 'POST' && path === '/api/edition/mend') value = game.editionMend(id);
  else if (req.method === 'POST' && path === '/api/edition/favorites')
    value = game.editionFavorites(id, body.categories);
  else if (req.method === 'POST' && path === '/api/edition/level') value = game.editionLevel(id, body.tier);
  else if (req.method === 'POST' && path === '/api/edition/recall')
    value = game.editionRecall(id, body.cardId);
  else if (req.method === 'GET' && /^\/api\/edition\/weeks\/\d{4}-\d{2}-\d{2}$/.test(path))
    value = game.editionWeek(id, path.split('/')[4]);
  else if (req.method === 'GET' && /^\/api\/edition\/rounds\/[a-f0-9-]{36}$/.test(path))
    value = game.editionRoundStatus(id, path.split('/')[4]);
  else if (req.method === 'POST' && /^\/api\/edition\/rounds\/[a-f0-9-]{36}\/next$/.test(path))
    value = game.editionNext(id, path.split('/')[4]);
  else if (req.method === 'GET' && path === '/api/explore/state') value = game.explorationState(id);
  else if (req.method === 'GET' && path === '/api/explore/notebook') value = game.notebook(id);
  else if (
    req.method === 'GET' &&
    /^\/api\/explore\/cards\/[a-z][a-z0-9-]{0,79}\/connections$/.test(path)
  )
    value = game.connections(id, path.split('/')[4]);
  else if (req.method === 'POST' && path === '/api/explore/settings')
    value = game.configure(id, body.difficulty);
  else if (req.method === 'POST' && path === '/api/explore/trails/preference')
    value = game.selectTrail(id, body);
  else if (req.method === 'POST' && path === '/api/explore/daily') value = game.openDaily(id);
  else if (req.method === 'POST' && path === '/api/explore/nodes')
    value = game.openNode(id, body.regionId, body.difficulty, body.nodeId);
  else if (req.method === 'POST' && path === '/api/explore/recovery')
    value =
      body.encounterId !== undefined
        ? game.reopenPending(id, body.encounterId)
        : game.reopen(id, body.cardId);
  else if (
    req.method === 'POST' &&
    /^\/api\/explore\/cards\/[a-z][a-z0-9-]{0,79}\/journal$/.test(path)
  )
    value = game.updateJournal(id, path.split('/')[4], body);
  else if (
    req.method === 'POST' &&
    /^\/api\/explore\/cards\/[a-z][a-z0-9-]{0,79}\/feedback$/.test(path)
  )
    value = game.submitFeedback(id, path.split('/')[4], body);
  else if (req.method === 'GET' && /^\/api\/explore\/cards\/[a-z][a-z0-9-]{0,79}$/.test(path))
    value = game.collectedDetail(id, path.split('/').at(-1));
  else if (
    /^\/api\/explore\/encounters\/[a-f0-9-]+(?:\/(?:answer|reveal|finish|leave))?$/.test(path)
  ) {
    const parts = path.split('/'),
      eid = parts[4];
    if (req.method === 'GET' && !parts[5]) value = game.presentEncounter(game.encounter(id, eid));
    else if (req.method === 'POST' && parts[5] === 'answer')
      value = game.answerEncounter(id, eid, body.sequence, body.choice);
    else if (req.method === 'POST' && parts[5] === 'reveal') value = game.revealEncounter(id, eid);
    else if (req.method === 'POST' && parts[5] === 'finish')
      value = game.acknowledgeEncounter(id, eid);
    else if (req.method === 'POST' && parts[5] === 'leave') value = game.abandonEncounter(id, eid);
    else throw new GameError('NOT_FOUND', '주소를 찾을 수 없어요.', 404);
  } else if (req.method === 'GET' && path === '/api/state') value = game.state(id);
  else if (req.method === 'GET' && path === '/api/export') {
    headers['Content-Disposition'] = 'attachment; filename="aneun-island-records.json"';
    value = game.export(id);
  } else if (req.method === 'POST' && path === '/api/avatar')
    value = game.setAvatar(id, body.variant, body.regionId);
  else if (req.method === 'POST' && path === '/api/preference')
    value = game.setPreference(id, body.regionId);
  else if (req.method === 'POST' && path === '/api/purchases')
    value = game.purchase(id, body.itemId);
  else if (req.method === 'POST' && path === '/api/equipment')
    value = game.equip(id, body.slot, body.itemId);
  else if (req.method === 'GET' && /^\/api\/cards\/[a-z-]+$/.test(path))
    value = game.card(id, path.split('/').at(-1));
  else if (req.method === 'POST' && /^\/api\/cards\/[a-z-]+\/read$/.test(path))
    value = game.card(id, path.split('/')[3], true);
  else if (/^\/api\/sessions\/[a-f0-9-]+(?:\/(?:answer|ack|cancel))?$/.test(path)) {
    const parts = path.split('/'),
      sessionId = parts[3];
    if (req.method === 'GET' && !parts[4]) value = game.present(game.session(id, sessionId));
    else if (req.method === 'POST' && parts[4] === 'answer')
      value = game.answer(id, sessionId, body.step, body.answer ?? body.choice);
    else if (req.method === 'POST' && parts[4] === 'ack')
      value = game.acknowledge(id, sessionId, body.step);
    else if (req.method === 'POST' && parts[4] === 'cancel')
      value = game.cancelRetry(id, sessionId);
    else throw new GameError('NOT_FOUND', '주소를 찾을 수 없어요.', 404);
  } else throw new GameError('NOT_FOUND', '주소를 찾을 수 없어요.', 404);
  return { value, headers };
}
