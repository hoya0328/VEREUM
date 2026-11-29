import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { ExplorationGame } from '../server/exploration.mjs';

// The source is read-only. Exercise startup migration on an explicit private copy.
const source = resolve(process.env.ANEUN_DB ?? '.data/aneun-island.sqlite');
const work = resolve('.tmp/migration-qa');
await mkdir(work, { recursive: true });
const folder = await mkdtemp(join(work, 'copy-'));
const target = join(folder, 'records.sqlite');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
function fingerprint(db, names) {
  return names.map((name) => {
    const rows = db.prepare('SELECT * FROM ' + quote(name) + ' ORDER BY rowid').all();
    return { table: name, rows: rows.length, hash: digest(rows) };
  });
}
const original = new DatabaseSync(source, { readOnly: true });
let before;
try {
  assert.equal(original.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  const names = original
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map(({ name }) => name);
  // Fingerprint the consistent backup, so unrelated live writes cannot cause a false failure.
  await backup(original, target);
  const copied = new DatabaseSync(target, { readOnly: true });
  try {
    before = fingerprint(copied, names);
  } finally {
    copied.close();
  }
} finally {
  original.close();
}
const migrated = new ExplorationGame(target);
let result;
try {
  const after = fingerprint(
    migrated.db,
    before.map(({ table }) => table),
  );
  assert.deepEqual(after, before, 'startup must preserve every existing row and value');
  assert.equal(migrated.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(migrated.db.prepare('PRAGMA foreign_key_check').all().length, 0);
  for (const table of [
    'personal_cards',
    'content_feedback',
    'record_recovery_keys',
    'record_recovery_claims',
  ])
    assert(
      migrated.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table),
    );
  result = {
    checkedAt: new Date().toISOString(),
    sourceOpenedReadOnly: true,
    testedIsolatedCopy: true,
    tablesPreserved: before.length,
    rowsPreserved: before.reduce((sum, table) => sum + table.rows, 0),
    originalRowsHash: digest(before),
    integrity: 'ok',
    foreignKeys: 'ok',
    status: 'PASS',
  };
} finally {
  migrated.close();
}
await writeFile(join(work, 'latest-result.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
