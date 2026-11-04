import { cardImage } from './island-world.js';
import { questionPreview } from './question-presentation.js';
// Presentation only: the server has already fixed this day's encounter.
export function shouldDrawDaily(state, result) {
  return (
    !state.daily &&
    !state.activeEncounter &&
    ['daily', 'daily-recovery'].includes(result.mode) &&
    result.phase === 'question'
  );
}

export function drawDailyCard({ dialog, encounter, region, esc, signal }) {
  if (signal.aborted) return Promise.resolve(false);
  const card = encounter.card,
    grade = { bronze: '브론즈', silver: '실버', gold: '골드' }[card.difficulty],
    preview = questionPreview(card, region),
    image = preview.hideCollectibleArt ? preview.fallbackImage : (cardImage(card) ?? region.image);
  dialog.innerHTML = `<div class="draw-heading"><p class="eyebrow">하루 하나의 발견</p><h2 id="draw-title">오늘의 한 장을 뽑았어요.</h2><p id="draw-instruction">카드를 뒤집어 어떤 발견인지 확인해보세요.</p></div>
  <div class="draw-table"><span class="deck-ghost ghost-one" aria-hidden="true"></span><span class="deck-ghost ghost-two" aria-hidden="true"></span>
    <button class="draw-card" type="button" aria-label="오늘의 카드 뒤집기" aria-describedby="draw-instruction">
      <span class="draw-face draw-back" aria-hidden="true"><span class="draw-brand">VEREUM</span><span class="draw-compass">✦</span><span>하루 하나의 발견</span><span class="draw-serial">나의 작은 모험 수첩</span></span>
      <span class="draw-face draw-front grade-${card.difficulty}" aria-hidden="true"><span class="draw-front-top">VEREUM <span>No.${card.number == null ? '???' : String(card.number).padStart(3, '0')}</span></span><img class="unique-card-art" src="${esc(image)}" alt=""><span class="draw-domain">${esc(region.domain)}</span><strong>${esc(preview.title)}</strong><span class="grade-badge grade-${card.difficulty}">${grade}</span></span>
    </button>
  </div><div class="draw-actions"><p class="draw-status" role="status">뽑은 카드는 정답을 맞히면 내 도감에 남아요.</p><button class="button primary wide" type="button" data-draw-next>카드 뒤집기</button><button class="text-button" type="button" data-draw-later>나중에 이어하기</button></div>`;
  const cardButton = dialog.querySelector('.draw-card'),
    next = dialog.querySelector('[data-draw-next]'),
    later = dialog.querySelector('[data-draw-later]');
  let flipped = false,
    settled = false;
  return new Promise((resolve, reject) => {
    function cleanup() {
      signal.removeEventListener('abort', abort);
      dialog.removeEventListener('cancel', cancel);
      dialog.removeEventListener('close', closed);
      cardButton.removeEventListener('click', flip);
      next.removeEventListener('click', advance);
      later.removeEventListener('click', abort);
    }
    function finish(proceed) {
      if (settled) return;
      settled = true;
      cleanup();
      if (dialog.open) dialog.close();
      dialog.innerHTML = '';
      resolve(proceed);
    }
    function flip() {
      if (flipped) return;
      flipped = true;
      dialog.classList.add('is-flipped');
      dialog.querySelector('.draw-front').setAttribute('aria-hidden', 'false');
      cardButton.setAttribute('aria-label', `${grade} · ${preview.title} · 오늘 뽑은 카드`);
      next.textContent = '문제 펼치기';
      dialog.querySelector('#draw-instruction').textContent =
        `${region.name}에서 온 ${grade} 카드예요.`;
      dialog.querySelector('.draw-status').textContent =
        encounter.mode === 'daily-recovery'
          ? '다시 만나는 발견이에요. 정답으로 수집해보세요.'
          : '어떤 문제일까요? 정답을 맞혀 한 장을 모아보세요.';
      cardButton.focus({ preventScroll: true });
    }
    function advance() {
      if (flipped) finish(true);
      else flip();
    }
    function abort() {
      finish(false);
    }
    function closed() {
      finish(false);
    }
    function cancel(event) {
      event.preventDefault();
      abort();
    }
    dialog.classList.remove('is-flipped');
    cardButton.addEventListener('click', flip);
    next.addEventListener('click', advance);
    later.addEventListener('click', abort);
    signal.addEventListener('abort', abort, { once: true });
    dialog.addEventListener('cancel', cancel);
    dialog.addEventListener('close', closed);
    try {
      dialog.showModal();
      cardButton.focus({ preventScroll: true });
    } catch (error) {
      cleanup();
      dialog.innerHTML = '';
      reject(error);
    }
  });
}
