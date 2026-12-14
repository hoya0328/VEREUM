// gallery.html을 만들어요. CSS와 그림을 파일 안에 넣어서 어디서 열어도 보여요(커밋하지 않아요).
// 저장소 맨 위에서: node design/card-art-batch-20261213/build-gallery.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CATEGORIES, TIERS, frameSprite, cardBack, cardFront } from '../../public/edition/edition-card.js';
import { defaultExplorationCatalog } from '../../server/exploration-catalog.mjs';
import { cardMetadata } from '../../server/exploration-bank.mjs';

const cards = defaultExplorationCatalog.active.map(cardMetadata);
const tiers = Object.keys(TIERS);
const pub = (path) => new URL('../../public/' + path, import.meta.url);
const css = ['edition/tokens.css', 'edition/card.css'].map((f) => readFileSync(pub(f), 'utf8')).join('\n');
const inline = (html) => html.replace(/src="\/(assets\/[^"]+\.webp)"/g, (_, path) => `loading="lazy" src="data:image/webp;base64,${readFileSync(pub(path)).toString('base64')}"`);
const body = frameSprite() + Object.keys(CATEGORIES).map((r) => {
  const own = cards.filter((c) => c.regionId === r);
  if (!own.length) return '';
  return `<h1>${CATEGORIES[r]} ${own.length}장</h1><h2>뒷면 (등급별 공통, 정답이 드러나지 않아요)</h2><div class="grid backs">${tiers.map((t) => cardBack({ regionId: r, difficulty: t })).join('')}</div>`
    + tiers.map((t) => {
      const list = own.filter((c) => c.difficulty === t);
      return list.length ? `<h2>${TIERS[t].name} ${list.length}장</h2><div class="grid">${list.map((c) => cardFront(c)).join('')}</div>` : '';
    }).join('');
}).join('');
writeFileSync(new URL('gallery.html', import.meta.url), `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>VEREUM 카드 ${cards.length}장</title>
<style>
${css}
body{margin:0;background:#17181c;color:#fff;font-family:"Malgun Gothic",sans-serif;padding:20px}
h1{font-size:24px;margin:44px 0 0}
h2{font-size:18px;margin:28px 0 12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;max-width:1300px}
.backs{grid-template-columns:repeat(3,150px)}
.grid .ecard{width:100%}
</style>
<main>${inline(body)}</main>
</html>
`);
console.log(cards.length, 'cards');
