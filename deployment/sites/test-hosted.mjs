import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { DatabaseSync as SnapshotDatabase, initializeSqlite } from './sqlite-adapter.mjs';
import { withSnapshot, MAX_SNAPSHOT_BYTES } from './snapshot-store.mjs';

const folder = resolve(process.argv[2] ?? '.tmp/hosting-v014/site');
await initializeSqlite();
let worker;
try {
  worker = (await import(pathToFileURL(resolve(folder, 'dist/server/index.js')))).default;
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const db = new DatabaseSync(':memory:');
db.exec(readFileSync('deployment/sites/drizzle/0000_hosted_state.sql', 'utf8'));
function prepare(sql, params = []) {
  return {
    sql,
    params,
    bind(...values) {
      return prepare(sql, values);
    },
    async first(column) {
      const row = db.prepare(sql).get(...params);
      return column ? (row?.[column] ?? null) : (row ?? null);
    },
    runSync() {
      const result = db.prepare(sql).run(...params);
      return { success: true, meta: { changes: result.changes } };
    },
    async run() {
      return this.runSync();
    },
  };
}
const env = {
  VEREUM_LOCAL_PREVIEW: '1',
  DB: {
    prepare,
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const statement of statements) results.push(statement.runSync());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  },
  ASSETS: { fetch: async () => new Response('asset') },
};
const origin = 'http://127.0.0.1:4205';
async function request(path, { cookie, body, scope, originHeader = origin } = {}) {
  const response = await worker.fetch(
    new Request(origin + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json', origin: originHeader }),
        ...(scope ? { 'x-vereum-record-scope': scope } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
  );
  return { response, data: await response.json() };
}
const a = await request('/api/explore/state');
assert.equal(a.response.status, 200, JSON.stringify(a.data));
const cookieA = a.response.headers.get('set-cookie').split(';')[0];
const b = await request('/api/explore/state');
const cookieB = b.response.headers.get('set-cookie').split(';')[0];
assert.notEqual(a.data.recordScope, b.data.recordScope);
assert.equal(
  (
    await request('/api/avatar', {
      cookie: cookieA,
      scope: a.data.recordScope,
      body: { variant: 'male', regionId: 'harbor' },
    })
  ).response.status,
  200,
);
assert.equal(
  (
    await request('/api/avatar', {
      cookie: cookieB,
      scope: b.data.recordScope,
      body: { variant: 'female', regionId: 'science' },
    })
  ).response.status,
  200,
);
const opened = await request('/api/explore/daily', {
  cookie: cookieA,
  scope: a.data.recordScope,
  body: {},
});
assert.equal(opened.response.status, 200, JSON.stringify(opened.data));
assert(!Object.hasOwn(opened.data, 'correct'));
const encounterId = opened.data.id;
const before = db.prepare('SELECT revision FROM vereum_hosted_state').get().revision;
const denied = await request('/api/explore/encounters/' + encounterId, { cookie: cookieB });
assert.equal(denied.response.status, 404);
assert.equal(
  (
    await request('/api/explore/settings', {
      cookie: cookieB,
      scope: a.data.recordScope,
      body: { difficulty: 'gold' },
    })
  ).response.status,
  409,
);
assert.equal(
  (
    await request('/api/explore/settings', {
      cookie: cookieA,
      body: { difficulty: 'gold' },
      originHeader: 'https://invalid.example',
    })
  ).response.status,
  403,
);
assert.equal((await request('/api/explore/notebook')).response.status, 404);
for (const path of [
  '/server/index.js',
  '/.data/aneun-island.sqlite',
  '/content/reviewed/bank.json',
  '/.env',
])
  assert.equal((await request(path)).response.status, 404);

function privateQuestion(id) {
  const stored = db.prepare('SELECT payload FROM vereum_hosted_state').get();
  const view = new SnapshotDatabase(new Uint8Array(stored.payload));
  try {
    return JSON.parse(
      view.prepare('SELECT question_json FROM explore_encounters WHERE id=?').get(id).question_json,
    );
  } finally {
    view.close();
  }
}
const question = privateQuestion(encounterId);
const parallel = await Promise.all(
  Array.from({ length: 3 }, () =>
    request('/api/explore/encounters/' + encounterId + '/answer', {
      cookie: cookieA,
      scope: a.data.recordScope,
      body: { sequence: 0, choice: question.correct },
    }),
  ),
);
assert(parallel.every(({ response }) => response.status === 200));
const earned = await request('/api/explore/state', { cookie: cookieA });
assert.equal(earned.data.player.points, 25);
assert.equal(earned.data.collection.filter((card) => card.owned).length, 1);
const save = await request('/api/explore/cards/' + question.id + '/journal', {
  cookie: cookieA,
  scope: a.data.recordScope,
  body: { note: '호스팅 검증의 합성 메모', revision: 0, expectedRecordScope: a.data.recordScope },
});
assert.equal(save.response.status, 200);
assert.equal(save.data.recordScope, a.data.recordScope);
const otherDetail = await request('/api/explore/cards/' + question.id, { cookie: cookieB });
assert.equal(otherDetail.data.journal, undefined);
assert(!JSON.stringify(otherDetail.data).includes('합성 메모'));
const notebook = await request('/api/explore/notebook', { cookie: cookieA });
assert.equal(notebook.data.entries[0].note, '호스팅 검증의 합성 메모');
const readRevision = db.prepare('SELECT revision FROM vereum_hosted_state').get().revision;
const concurrentReads = await Promise.all(
  Array.from({ length: 6 }, () =>
    request('/api/explore/cards/' + question.id, { cookie: cookieA }),
  ),
);
assert(
  concurrentReads.every(({ response, data }) => response.status === 200 && data.owned === true),
);
assert.equal(db.prepare('SELECT revision FROM vereum_hosted_state').get().revision, readRevision);
const otherNotebook = await request('/api/explore/notebook?playerId=forged', { cookie: cookieB });
assert.deepEqual(otherNotebook.data.entries, []);
const badWrite = await request('/api/explore/cards/' + question.id + '/journal', {
  cookie: cookieB,
  scope: b.data.recordScope,
  body: { note: '다른 소유자는 쓰지 못함', revision: 0 },
});
assert.equal(badWrite.response.status, 403);

// 계정: 가입하면 카드가 이어지고, 옛 손님 쿠키는 끊기고, 다른 기기에서 로그인돼요.
const nextCookie = (result) => result.response.headers.get('set-cookie').split(';')[0];
const credentials = { email: 'hosted-reader@example.com', password: 'quiet-river-42' };
const joined = await request('/api/account/signup', {
  cookie: cookieA,
  body: { ...credentials, agree: true },
});
assert.equal(joined.response.status, 200, JSON.stringify(joined.data));
const session = nextCookie(joined);
assert.equal(
  (await request('/api/explore/state', { cookie: session })).data.recordScope,
  a.data.recordScope,
);
assert.equal((await request('/api/account', { cookie: cookieA })).response.status, 404);
const wrongLogin = await request('/api/account/login', {
  cookie: cookieB,
  body: { ...credentials, password: 'wrong-pass-1' },
});
assert.equal(wrongLogin.response.status, 401);
assert.equal(wrongLogin.response.headers.get('set-cookie'), null);
const secondDevice = await request('/api/account/login', { cookie: cookieB, body: credentials });
assert.equal(secondDevice.response.status, 200, JSON.stringify(secondDevice.data));
const signedOut = await request('/api/account/logout', { cookie: nextCookie(secondDevice), body: {} });
assert.match(signedOut.response.headers.get('set-cookie'), /^aneun_guest=;.*Max-Age=0/);
assert.equal((await request('/api/account', { cookie: session })).data.account.email, credentials.email);

const pristine = db.prepare('SELECT checksum,revision FROM vereum_hosted_state').get();
db.prepare('UPDATE vereum_hosted_state SET checksum=?').run('invalid-test-checksum');
const corrupted = await request('/api/explore/state', { cookie: cookieA });
assert.equal(corrupted.response.status, 503);
assert.equal(corrupted.data.error.code, 'STORAGE_INTEGRITY');
assert.equal(
  db.prepare('SELECT revision FROM vereum_hosted_state').get().revision,
  pristine.revision,
);
db.prepare('UPDATE vereum_hosted_state SET checksum=?').run(pristine.checksum);
let closed = false;
await assert.rejects(
  withSnapshot(
    env.DB,
    () => ({
      db: { snapshot: () => new Uint8Array(MAX_SNAPSHOT_BYTES + 1) },
      close() {
        closed = true;
      },
    }),
    () => null,
  ),
  { code: 'STORAGE_CAPACITY' },
);
assert(closed);
assert.equal(
  db.prepare('SELECT revision FROM vereum_hosted_state').get().revision,
  pristine.revision,
);
const backupCount = db.prepare('SELECT count(*) count FROM vereum_hosted_backups').get().count;
assert(backupCount > 0 && backupCount <= 8);
assert(db.prepare('SELECT revision FROM vereum_hosted_state').get().revision >= before);
console.log(
  JSON.stringify({
    status: 'PASS',
    positiveOwners: 2,
    anonymousPrivateDenied: true,
    nonOwnerEncounterDenied: true,
    staleWriteBlocked: true,
    crossOriginBlocked: true,
    privateFilesBlocked: true,
    parallelCorrectReplies: parallel.length,
    awardedOnce: true,
    privateNotebookIsolated: true,
    accountSignupLoginLogout: true,
    concurrentReadReplies: concurrentReads.length,
    readsDoNotWriteSnapshots: true,
    corruptAndOversizedSnapshotsFailClosed: true,
    backups: backupCount,
  }),
);
db.close();
