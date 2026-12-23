// 카드 모양 HTML을 만드는 순수 함수들이에요(인라인 style 없음, 보안 정책에 안전). 모든 화면과 테스트가 같이 써요.
import { ART } from './art-ids.js';

// 새 화면의 범주 10개(server/edition-categories.mjs와 같은 id). 아래 넷은 예전에 모은 카드를 보여 줄 때만 써요.
export const CATEGORIES = Object.freeze({
  economics: '경제학',
  finance: '금융',
  investment: '투자',
  'civil-law': '민법',
  psychology: '심리학',
  'korean-history': '한국사',
  'world-history': '세계사',
  'world-geography': '세계지리',
  astronomy: '천문학',
  biology: '생명과학',
  harbor: '생활경제',
  civic: '사회·미디어',
  science: '우주·항공',
  history: '한국사',
});
export const TIERS = Object.freeze({
  bronze: { name: '브론즈', stops: ['#f0b48a', '#8a4a26', '#d98c5c', '#6d3618'] },
  silver: { name: '실버', stops: ['#ffffff', '#767d8a', '#dfe4ee', '#5d6470'] },
  gold: { name: '골드', stops: ['#fff1b8', '#a8721a', '#ffd86a', '#8c5a0c'] },
});
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// 이름 길이에 따라 글자 크기를 골라요. 가장 긴 이름은 16글자이고 두 줄로 나와요.
export const termClass = (title) => (title.length <= 3 ? 't3' : title.length <= 5 ? 't5' : 't7');
export const cardNumber = (n) => `No.${String(n).padStart(3, '0')}`;
const variant = (seed) => `v${[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6}`;

// 얻었거나 공개된 앞면에서만 써요. 뒷면에는 절대 쓰지 않아요.
export const ownArt = (card) => (ART.has(card.id) ? `/assets/edition/cards/${card.id}.webp` : null);

function frameBody(tier) {
  const fill = `url(#edition-${tier})`;
  const rect = (i, w, rx) =>
    `<rect x="${i}" y="${i}" width="${500 - 2 * i}" height="${700 - 2 * i}" rx="${rx}" fill="none" stroke="${fill}" stroke-width="${w}"/>`;
  const gem = (x, y) => `<path d="M${x} ${y - 15}L${x + 15} ${y}L${x} ${y + 15}L${x - 15} ${y}Z" fill="${fill}"/>`;
  if (tier === 'bronze') return rect(5, 10, 31);
  if (tier === 'silver') return rect(6, 12, 30) + rect(26, 4, 17);
  return rect(8, 16, 29) + rect(30, 4, 12) + gem(36, 36) + gem(464, 36) + gem(36, 664) + gem(464, 664);
}
export const frame = (tier) =>
  `<svg viewBox="0 0 500 700" aria-hidden="true" focusable="false">${frameBody(tier)}</svg>`;

// 테두리 그라데이션은 페이지에 한 번만 정의하고, 모든 카드 테두리가 id로 가져다 써요.
export function frameSprite() {
  const defs = Object.entries(TIERS)
    .map(
      ([tier, t]) =>
        `<linearGradient id="edition-${tier}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="500" y2="700">${t.stops
          .map((c, i) => `<stop offset="${i / 3}" stop-color="${c}"/>`)
          .join('')}</linearGradient>`,
    )
    .join('');
  return `<svg width="0" height="0" aria-hidden="true" focusable="false" class="sprite"><defs>${defs}</defs></svg>`;
}

const label = (card) => `${CATEGORIES[card.regionId]} ${TIERS[card.difficulty].name}`;

// 뒷면: 분야와 등급만 보여줘요. 이름·번호처럼 아직 못 얻은 카드의 정체는 절대 안 넣어요.
export function cardBack({ regionId, difficulty }, extra = '') {
  return `<div class="ecard back ${extra}" data-region="${regionId}" data-tier="${difficulty}" role="img" aria-label="카드 뒷면, ${label({ regionId, difficulty })}"><img src="/assets/edition/${regionId}.webp" alt="">${frame(difficulty)}<span class="cap">${label({ regionId, difficulty })}</span></div>`;
}

// 앞면: 얻었거나 공개된 카드만. attrs를 주면 버튼이 돼요.
export function cardFront(card, { extra = '', attrs = '' } = {}) {
  const tag = attrs ? 'button type="button"' : 'div';
  const end = attrs ? 'button' : 'div';
  const art = ownArt(card);
  const caption = `${CATEGORIES[card.regionId]}${art ? ' ' : '<br>'}${TIERS[card.difficulty].name}`;
  return `<${tag} class="ecard front ${art ? 'art' : variant(card.id)} ${extra}" data-region="${card.regionId}" data-tier="${card.difficulty}" ${attrs}><img src="${art ?? `/assets/edition/${card.regionId}.webp`}" alt=""><span class="no">${cardNumber(card.number)}</span><span class="term ${termClass(card.title)}">${escapeHtml(card.title)}</span><span class="cap">${caption}</span>${frame(card.difficulty)}</${end}>`;
}

// 아직 못 얻은 자리: 등급 테두리가 옅은 빈 카드예요. 이름·번호는 넣지 않아요.
export const emptySlot = (card) =>
  `<div class="eslot blank">${frame(card.difficulty)}<span class="mark" aria-hidden="true">VEREUM</span><span class="cap">${TIERS[card.difficulty].name}<span class="sr"> 비어 있어요</span></span></div>`;
