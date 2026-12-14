import { illustratedCardIds } from './illustrated-cards.js';
import { ownArt } from './edition/edition-card.js';
// Presentation only: travelling never starts a question or spends a life.
export const islandWorlds = Object.freeze({
  harbor: {
    subtitle: '가격표와 돈의 흐름을 읽는 섬',
    route: '등대의 불빛을 따라 무역항으로',
    landmarks: ['교역시장', '화물 부두', '항구 등대'],
  },
  civic: {
    subtitle: '동네의 규칙과 뉴스가 만들어지는 섬',
    route: '돌다리를 건너 시민 광장으로',
    landmarks: ['시민 의회', '신문 인쇄소', '기록 보관소'],
  },
  science: {
    subtitle: '별을 관측하고 비행의 원리를 발견하는 섬',
    route: '별의 항로를 따라 천문대로',
    landmarks: ['별빛 천문대', '전파 관측소', '로켓 발사장'],
  },
  history: {
    subtitle: '기록과 배움에서 조선의 삶을 발견하는 섬',
    route: '도성의 문을 지나 한양의 기록 속으로',
    landmarks: ['궁궐 기록원', '마을 서당', '도성 시장'],
  },
});
export function cardImage(card) {
  if (typeof card?.id !== 'string' || !/^[a-z0-9-]+$/.test(card.id)) return null;
  return illustratedCardIds.has(card.id)
    ? `/assets/illustrated/${card.id}.webp`
    : (ownArt(card) ?? `/assets/cards/${card.id}.svg`);
}
export function worldImage(region) {
  return islandWorlds[region?.id] ? `/assets/illustrated/${region.id}-chapter.webp` : region?.image;
}
export function travelIsland({ dialog, region, esc, signal }) {
  if (signal.aborted || !islandWorlds[region.id]) return Promise.resolve(false);
  const world = islandWorlds[region.id];
  dialog.className = `island-transit world-${region.id}`;
  dialog.innerHTML = `<div class="transit-window"><p class="transit-route">${esc(world.route)}</p><div class="transit-portal" aria-hidden="true"><span></span><img src="${esc(worldImage(region))}" alt=""></div><h2 id="transit-title">${esc(region.name)}</h2><p>${esc(world.subtitle)}</p><p class="transit-status" role="status">섬을 준비하고 있어요…</p><div class="transit-actions"><button class="button primary" data-transit-enter disabled>도착하기</button><button class="text-button" data-transit-cancel>이동 취소</button></div></div>`;
  return new Promise((resolve) => {
    const enter = dialog.querySelector('[data-transit-enter]');
    const cancelButton = dialog.querySelector('[data-transit-cancel]');
    const image = dialog.querySelector('img');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let settled = false,
      ready = false,
      arrivalTimer,
      fallbackTimer;
    function finish(value) {
      if (settled) return;
      settled = true;
      clearTimeout(arrivalTimer);
      clearTimeout(fallbackTimer);
      signal.removeEventListener('abort', abort);
      dialog.removeEventListener('cancel', cancel);
      dialog.removeEventListener('close', abort);
      image.removeEventListener('load', loaded);
      image.removeEventListener('error', failed);
      if (dialog.open) dialog.close();
      dialog.innerHTML = '';
      resolve(value);
    }
    function loaded() {
      if (settled || ready) return;
      ready = true;
      clearTimeout(fallbackTimer);
      enter.disabled = false;
      dialog.querySelector('.transit-status').textContent = '항로가 열렸어요. 곧 도착해요.';
      dialog.classList.add('transit-ready');
      arrivalTimer = setTimeout(() => finish(true), reduced ? 0 : 1100);
    }
    function failed() {
      if (settled || ready) return;
      ready = true;
      enter.disabled = false;
      dialog.querySelector('.transit-status').textContent =
        '풍경을 불러오지 못했어요. 지도로 이동하거나 취소할 수 있어요.';
    }
    function abort() {
      finish(false);
    }
    function cancel(event) {
      event.preventDefault();
      abort();
    }
    enter.onclick = () => {
      if (ready) finish(true);
    };
    cancelButton.onclick = abort;
    image.addEventListener('load', loaded, { once: true });
    image.addEventListener('error', failed, { once: true });
    signal.addEventListener('abort', abort, { once: true });
    dialog.addEventListener('cancel', cancel);
    dialog.addEventListener('close', abort);
    fallbackTimer = setTimeout(failed, 4000);
    try {
      dialog.showModal();
      cancelButton.focus();
    } catch {
      finish(false);
      return;
    }
    if (image.complete) image.naturalWidth ? loaded() : failed();
  });
}
