import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CATEGORIES,
  TIERS,
  termClass,
  cardBack,
  cardFront,
  emptySlot,
  ownArt,
  frame,
  frameSprite,
  escapeHtml,
} from '../public/edition/edition-card.js';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { cardMetadata } from '../server/exploration-bank.mjs';

test('edition cards: all 3108 active cards render with no inline style and a valid frame', () => {
  const cards = defaultExplorationCatalog.active.map(cardMetadata);
  assert.equal(cards.length, 3108);
  for (const c of cards) {
    const html = cardFront(c);
    assert(!/style\s*=/.test(html), `${c.title}: inline style is blocked by CSP`);
    assert(html.includes(`data-region="${c.regionId}"`) && html.includes(`data-tier="${c.difficulty}"`));
    assert(html.includes(escapeHtml(c.title)));
    assert(Object.keys(CATEGORIES).includes(c.regionId) && TIERS[c.difficulty]);
    assert(['t3', 't5', 't7'].includes(termClass(c.title)));
  }
});

test('edition cards: tier frames differ and the back never reveals a title or number', () => {
  assert.notEqual(frame('bronze'), frame('silver'));
  assert.notEqual(frame('silver'), frame('gold'));
  assert.equal((frame('gold').match(/<path/g) ?? []).length, 4);
  const back = cardBack({ regionId: 'harbor', difficulty: 'bronze' });
  assert(!/No\.\d/.test(back) && !back.includes('class="term'));
  for (const tier of Object.keys(TIERS)) assert(frameSprite().includes(`id="edition-${tier}"`));
});

test('edition cards: per-question art belongs to an active card, exists, and never shows on the back', async () => {
  const cards = defaultExplorationCatalog.active.map(cardMetadata);
  const withArt = cards.filter((c) => ownArt(c));
  assert.equal(withArt.length, 3108);
  for (const c of withArt) {
    assert((await readFile(`public${ownArt(c)}`)).length < 60_000, `${c.title}: art over 60KB`);
    assert(cardFront(c).includes(ownArt(c)));
    assert(!cardBack(c).includes(c.id));
    assert(![c.id, escapeHtml(c.title), 'No.'].some((secret) => emptySlot(c).includes(secret)), 'an empty slot shows only the tier');
  }
});

test('edition cards: titles are escaped and tokens/css stay inline-style free', async () => {
  const html = cardFront({ id: 'x', title: '<b>&', number: 1, regionId: 'civic', difficulty: 'silver' });
  assert(!html.includes('<b>') && html.includes('&#60;b&#62;&#38;'));
  for (const file of ['public/edition/card.css', 'public/edition/tokens.css'])
    assert(!/@import|url\(['"]?https?:/.test(await readFile(file, 'utf8')), `${file}: no external fetch`);
});
