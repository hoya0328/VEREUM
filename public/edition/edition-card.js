// Pure, CSP-safe card markup (no inline styles). Used by every edition screen and by tests.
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

// Term font size by length; titles up to 9 characters exist in the 108-question pool.
export const termClass = (title) => (title.length <= 3 ? 't3' : title.length <= 5 ? 't5' : 't7');
export const cardNumber = (n) => `No.${String(n).padStart(3, '0')}`;
const variant = (seed) => `v${[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6}`;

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

// Gradients are defined once per page; every frame references them by id.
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

// Back: only region and difficulty. Never title, number or any pending identity.
export function cardBack({ regionId, difficulty }, extra = '') {
  return `<div class="ecard back ${extra}" data-region="${regionId}" data-tier="${difficulty}" role="img" aria-label="카드 뒷면, ${label({ regionId, difficulty })}"><img src="/assets/edition/${regionId}.webp" alt="">${frame(difficulty)}<span class="cap">${label({ regionId, difficulty })}</span></div>`;
}

// Front: only for owned/revealed cards. `attrs` makes it a button.
export function cardFront(card, { extra = '', attrs = '' } = {}) {
  const tag = attrs ? 'button type="button"' : 'div';
  const end = attrs ? 'button' : 'div';
  return `<${tag} class="ecard front ${variant(card.id)} ${extra}" data-region="${card.regionId}" data-tier="${card.difficulty}" ${attrs}><img src="/assets/edition/${card.regionId}.webp" alt=""><span class="no">${cardNumber(card.number)}</span><span class="term ${termClass(card.title)}">${escapeHtml(card.title)}</span><span class="cap">${CATEGORIES[card.regionId]}<br>${TIERS[card.difficulty].name}</span>${frame(card.difficulty)}</${end}>`;
}

export const emptySlot = (card) =>
  `<div class="eslot">${cardNumber(card.number)}<br>${TIERS[card.difficulty].name}</div>`;
