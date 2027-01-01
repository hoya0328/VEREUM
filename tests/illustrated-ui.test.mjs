import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { cardImage } from '../public/island-world.js';
import { illustratedCardIds } from '../public/illustrated-cards.js';
import { collectible } from '../public/exploration-ui.js';
import { createApp } from '../server.mjs';

test('활성 카드는 기존 ID의 서로 다른 WebP 원화를 사용하고 이전 카드는 보존한다', async () => {
  const hashes = new Set();
  for (const card of defaultExplorationCatalog.active) {
    const image = cardImage(card);
    assert.equal(image, illustratedCardIds.has(card.id) ? `/assets/illustrated/${card.id}.webp` : `/assets/edition/cards/${card.id}.webp`);
    const bytes = await readFile('public' + image);
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
    assert(bytes.length > 1024);
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(hashes.size, defaultExplorationCatalog.active.length, 'each concept has an individual illustration');
  assert.equal(cardImage({ id: 'exchange-bronze' }), '/assets/cards/exchange-bronze.svg');
  for (const id of ['../secret', 'https://example.com/art', '<script>', '', null])
    assert.equal(cardImage({ id }), null);
});

test('미수집 카드는 앞면 파일을 요청하지 않고 획득 후에만 원화를 렌더링한다', () => {
  const card = defaultExplorationCatalog.active[0];
  const ctx = {
    esc: (s) => String(s ?? ''),
    state: { regions: [{ id: card.regionId, domain: '생활경제' }] },
  };
  const missing = collectible(ctx, card, { missing: true });
  assert(missing.includes('/assets/illustrated/card-back.webp'));
  assert(!missing.includes(`/${card.id}.webp`));
  assert(!missing.includes('No.'));
  const earned = collectible(ctx, card);
  assert(earned.includes(cardImage(card)));
  assert(earned.includes(`No.${String(card.number).padStart(3, '0')}`));
});

test('새 서체와 실행 원화만 공개하고 원본·제작지시·사용자 DB는 계속 차단한다', async (t) => {
  const { server, game } = await createApp({ database: ':memory:' });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(async () => {
    await new Promise((done) => {
      server.close(done);
      server.closeAllConnections();
    });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const font = await fetch(base + '/assets/fonts/cormorant-garamond.woff');
  assert.equal(font.status, 200);
  assert.equal(font.headers.get('content-type'), 'font/woff');
  for (const path of [
    '/design/black-app-v010/source/card-back.png',
    '/design/black-app-v010/source/app-icon.json',
    '/.data/aneun-island.sqlite',
    '/content/reviewed/discovery.json',
    '/content/editorial/history.json',
    '/content/reviewed/history.json',
    '/design/joseon-v014/source/hopae.png',
  ])
    assert.equal((await fetch(base + path)).status, 404, path);
  assert.equal(
    game.one('SELECT COUNT(*) AS n FROM players').n,
    0,
    'static requests do not create guests',
  );
});
