import { DatabaseSync } from 'node:sqlite';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function editorialFeedback(db) {
  const exists = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='content_feedback'")
    .get();
  if (!exists) return { total: 0, groups: [], recent: [] };
  return {
    total: db.prepare('SELECT COUNT(*) AS n FROM content_feedback').get().n,
    groups: db
      .prepare(
        'SELECT card_id AS cardId,reason,COUNT(*) AS count,COUNT(DISTINCT player_id) AS readers,MAX(created_at) AS latestAt FROM content_feedback GROUP BY card_id,reason ORDER BY count DESC,latestAt DESC',
      )
      .all(),
    recent: db
      .prepare(
        'SELECT id,card_id AS cardId,reason,message,created_at AS createdAt FROM content_feedback ORDER BY created_at DESC,rowid DESC LIMIT 200',
      )
      .all(),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = new DatabaseSync(resolve(process.env.ANEUN_DB ?? '.data/aneun-island.sqlite'), {
    readOnly: true,
  });
  let report;
  try {
    report = {
      generatedAt: new Date().toISOString(),
      sourceOpenedReadOnly: true,
      containsUntrustedReaderComments: true,
      ...editorialFeedback(db),
    };
  } finally {
    db.close();
  }
  const folder = resolve('.tmp/editorial-feedback');
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'latest-review.json'), JSON.stringify(report, null, 2) + '\n', {
    mode: 0o600,
  });
  // Keep comments and player identifiers out of console/CI logs and the public tree.
  console.log(
    JSON.stringify({
      total: report.total,
      groups: report.groups.length,
      privateReport: '.tmp/editorial-feedback/latest-review.json',
      readOnly: true,
    }),
  );
}
