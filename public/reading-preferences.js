export const READING_SIZES = Object.freeze([
  { id: 'standard', label: '기본', description: '지금의 글자 크기' },
  { id: 'large', label: '크게', description: '조금 더 여유롭게 읽기' },
  { id: 'larger', label: '더 크게', description: '큰 글씨로 천천히 읽기' },
]);
const KEY = 'vereum-reading-size';
const valid = (value) => READING_SIZES.some(({ id }) => id === value);

export function loadReadingSize(storage) {
  try {
    const value = (storage ?? globalThis.localStorage)?.getItem(KEY);
    return valid(value) ? value : 'standard';
  } catch {
    return 'standard';
  }
}

export function applyReadingSize(
  value,
  { storage, root = globalThis.document?.documentElement } = {},
) {
  if (!valid(value)) throw new TypeError('올바른 글자 크기를 선택해주세요.');
  if (root) root.dataset.readingSize = value;
  try {
    (storage ?? globalThis.localStorage)?.setItem(KEY, value);
    return true;
  } catch {
    return false;
  }
}

export function readingPreferences(ctx, { expanded = false } = {}) {
  const selected = valid(ctx.readingSize) ? ctx.readingSize : 'standard';
  return `<details class="reading-preferences" ${expanded ? 'open' : ''}><summary>읽는 글자 크기</summary><div class="reading-size-options" role="group" aria-label="질문과 지식 글자 크기">${READING_SIZES.map(({ id, label, description }) => `<button type="button" data-action="reading-size" data-size="${id}" aria-pressed="${selected === id}" aria-label="${label}, ${description}">${label}</button>`).join('')}</div><p class="small muted">이 기기의 질문·선택지·힌트와 카드 본문에 적용해요. 휴대폰의 글자 확대 설정도 함께 사용할 수 있어요.</p></details>`;
}
