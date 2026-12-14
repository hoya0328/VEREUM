// 카드 모양 HTML을 만드는 순수 함수들이에요(인라인 style 없음, 보안 정책에 안전). 모든 화면과 테스트가 같이 써요.
export const CATEGORIES = Object.freeze({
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

// 이름 길이에 따라 글자 크기를 골라요. 108문제 중 이름은 최대 9글자예요.
export const termClass = (title) => (title.length <= 3 ? 't3' : title.length <= 5 ? 't5' : 't7');
export const cardNumber = (n) => `No.${String(n).padStart(3, '0')}`;
const variant = (seed) => `v${[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6}`;

// 문제마다 다른 그림이 있는 카드예요. design/card-concepts-20261208/export_art.py로 만들어요.
const ART = new Set([
  'v1-harbor-069a42d1b06b', 'v1-harbor-0870b30d28ad', 'v1-harbor-0c07e7b5e876',
  'v1-harbor-1ab1b2f77834', 'v1-harbor-20f6bda5e8bb', 'v1-harbor-2b9965e5d94c',
  'v1-harbor-3526bd93cee0', 'v1-harbor-36bfa1fd7ec5', 'v1-harbor-440f9e61496d',
  'v1-harbor-5825d547c043', 'v1-harbor-5f6dd12989be', 'v1-harbor-6d50bbcb3013',
  'v1-harbor-6e87c5a64cc0', 'v1-harbor-783de88e83fd', 'v1-harbor-7fc27e508213',
  'v1-harbor-818c094690a1', 'v1-harbor-8e1926390949', 'v1-harbor-8e7f80de59f7',
  'v1-harbor-922e33334410', 'v1-harbor-9324316b3ecc', 'v1-harbor-aa3900cc718d',
  'v1-harbor-bada97d0c3f1', 'v1-harbor-c6abb0b9254c', 'v1-harbor-d328542e5ff3',
  'v1-harbor-da0688bfa2ab', 'v1-harbor-e932e1bfc191', 'v1-harbor-f693aa97cf18',
  'v1-harbor-f7797ed7e4e3', 'v1-harbor-f7cffee3ee30', 'v1-harbor-fb0dd4cf22df',
]);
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

export const emptySlot = (card) =>
  `<div class="eslot">${TIERS[card.difficulty].name}<br>비어 있어요</div>`;
