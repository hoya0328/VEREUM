// Presentation only: travelling never starts a question or spends a life.
export const islandWorlds = Object.freeze({
  harbor: { subtitle: '바람과 거래가 오가는 푸른 항구', route: '물결 너머, 새로운 발견으로' },
  civic: {
    subtitle: '함께 사는 규칙을 발견하는 햇살 광장',
    route: '빛의 문을 지나, 시민의 광장으로',
  },
  science: {
    subtitle: '작은 질문이 우주로 이어지는 연구 정원',
    route: '별의 항로를 따라, 연구섬으로',
  },
});
export function cardImage(card) {
  return /^[a-z0-9-]+$/.test(card.id) ? `/assets/cards/${card.id}.svg` : null;
}
export function travelIsland({ dialog, region, esc, signal }) {
  if (signal.aborted || !islandWorlds[region.id]) return Promise.resolve(false);
  const world = islandWorlds[region.id];
  dialog.className = `island-transit world-${region.id}`;
  dialog.innerHTML = `<div class="transit-window"><p class="transit-route">${esc(world.route)}</p><div class="transit-portal" aria-hidden="true"><span></span><img src="${esc(region.image)}" alt=""></div><h2 id="transit-title">${esc(region.name)}으로 이동해요</h2><p>${esc(world.subtitle)}</p><p class="transit-status" role="status">목적지의 풍경을 준비하고 있어요…</p><div class="transit-actions"><button class="button primary" data-transit-enter disabled>도착하기</button><button class="text-button" data-transit-cancel>이동 취소</button></div></div>`;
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
