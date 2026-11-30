import { cardImage } from './island-world.js';
import { postcardContent, wrapCanvasText } from './card-tools.js';

const grades = Object.freeze({ bronze: '브론즈', silver: '실버', gold: '골드' });

// These public examples never enter the server's question bank or reward economy.
export const difficultyExamples = Object.freeze([
  Object.freeze({
    prompt: '가게에 ‘품절’이라고 적혀 있어요. 어떤 상황일까요?',
    choices: Object.freeze([
      '준비한 물건이 모두 팔렸어요',
      '가격을 잠시 낮췄어요',
      '새 물건이 도착했어요',
    ]),
    correct: 0,
    explanation: '품절은 준비한 물건이 다 팔려 현재 살 수 없다는 뜻이에요.',
  }),
  Object.freeze({
    prompt: '회의에서 ‘잠정적으로 정했다’고 말해요. 이 결정은 어떤 상태일까요?',
    choices: Object.freeze([
      '바꿀 수 없는 최종 결정이에요',
      '우선 정했지만 나중에 달라질 수 있어요',
      '아무 결정도 하지 않았어요',
    ]),
    correct: 1,
    explanation: '잠정적이라는 말은 우선 임시로 정한 상태를 나타내요.',
  }),
  Object.freeze({
    prompt: '같은 조건에서 두 선택이 ‘상호 배타적’이라면, 어떤 관계일까요?',
    choices: Object.freeze([
      '하나를 고르면 다른 하나를 함께 고를 수 없어요',
      '둘을 반드시 함께 골라야 해요',
      '두 선택의 결과가 항상 같아요',
    ]),
    correct: 0,
    explanation: '상호 배타적이라는 말은 같은 조건에서 둘이 동시에 성립할 수 없는 관계를 나타내요.',
  }),
]);

export function recommendedGrade(answers) {
  const correct = difficultyExamples.filter(
    (example, index) => answers[index] === example.correct,
  ).length;
  return correct === 3 ? 'gold' : correct === 2 ? 'silver' : 'bronze';
}

export function renderDifficultyTaster(ctx, { index = 0, answers = [] } = {}) {
  const { esc } = ctx;
  const example = difficultyExamples[index];
  if (!example) {
    const grade = recommendedGrade(answers);
    return `<section class="qa-tools qa-taster"><p class="qa-eyebrow">난도 맛보기</p><h2>어느 질문부터 만나볼까요?</h2><p class="qa-lead">이 예시에서는 ${grades[grade]}부터 살펴볼 수 있겠어요.</p><p>세 개의 공개 예시로 느껴본 제안이에요. 지식 수준을 판정한 결과는 아니며, 실제 질문의 난도는 다르게 느껴질 수 있어요.</p><button class="button primary" data-action="qa-taster-apply" data-grade="${grade}">${grades[grade]} 선택하기</button><button class="button secondary" data-action="qa-taster-restart">예시 다시 보기</button><p class="small muted">기존 질문과 기록은 그대로예요. 난도는 나중에도 직접 바꿀 수 있어요.</p></section>`;
  }
  const answered = Number.isInteger(answers[index]);
  return `<section class="qa-tools qa-taster"><p class="qa-eyebrow">난도 맛보기 · ${index + 1}/${difficultyExamples.length}</p><h2>${esc(example.prompt)}</h2><p class="qa-intro">카드 출제와 별개의 공개 예시예요. 라이프와 보상은 쓰거나 받지 않아요.</p><div class="qa-example-choices">${example.choices.map((choice, choiceIndex) => `<button class="button secondary ${answers[index] === choiceIndex ? 'is-selected' : ''}" data-action="qa-taster-answer" data-choice="${choiceIndex}" ${answered ? 'disabled' : ''}><span aria-hidden="true">${String.fromCharCode(65 + choiceIndex)}</span>${esc(choice)}</button>`).join('')}</div>${answered ? `<div class="qa-example-answer" role="status"><strong>${answers[index] === example.correct ? '이 뜻으로 읽을 수 있어요' : '이 말은 이렇게 읽어요'}</strong><p>${esc(example.explanation)}</p></div><button class="button primary" data-action="qa-taster-next">${index === difficultyExamples.length - 1 ? '시작 난도 살펴보기' : '다음 예시'}</button>` : ''}</section>`;
}

export function ownedSheetCandidates(state) {
  const seen = new Set();
  return [...(state.collection ?? []), ...(state.archiveCards ?? [])].filter((card) => {
    if (
      card?.owned !== true ||
      typeof card.id !== 'string' ||
      !/^[a-z0-9-]+$/.test(card.id) ||
      seen.has(card.id)
    )
      return false;
    seen.add(card.id);
    return true;
  });
}

export function renderKnowledgeSheet(
  ctx,
  { kind, selected = [], trail, busy = false, previewUrl = '', error = '', page = 0 },
) {
  const { esc } = ctx;
  const curation = kind === 'curation';
  const candidates = ownedSheetCandidates(ctx.state);
  const ready = typeof previewUrl === 'string' && previewUrl.startsWith('blob:');
  const pages = Math.max(1, Math.ceil(candidates.length / 6));
  const shownPage = Math.min(pages - 1, Math.max(0, Number.isSafeInteger(page) ? page : 0));
  const visible = candidates.slice(shownPage * 6, shownPage * 6 + 6);
  const title = curation ? '나의 취향 세 장' : '완성한 지식 여정';
  const required = curation ? 3 : 6;
  return `<section class="qa-tools qa-sheet"><p class="qa-eyebrow">나의 지식 그림</p><h2>${title}</h2><p class="qa-lead">${curation ? '좋아하는 그림 세 장을 골라, 한 장의 이미지로 간직해요.' : `${esc(trail?.title ?? '')}의 여섯 장을 함께 간직해요.`}</p><p class="small muted">모은 카드의 그림·단어·뜻만 담아요. 개인 메모와 계정 정보는 포함하지 않아요.</p>${curation ? `<p role="status">${selected.length}/3장 선택</p><div class="qa-selected-cards">${selected.map((id) => `<button class="text-button" data-action="qa-curation-toggle" data-card="${esc(id)}" ${busy ? 'disabled' : ''}>${esc(candidates.find((card) => card.id === id)?.title ?? '선택한 카드')} 빼기</button>`).join('')}</div><div class="qa-curation-grid">${visible.map((card) => `<button class="qa-curation-card ${selected.includes(card.id) ? 'is-selected' : ''}" data-action="qa-curation-toggle" data-card="${esc(card.id)}" aria-pressed="${selected.includes(card.id)}" ${busy ? 'disabled' : ''}><img src="${esc(cardImage(card))}" alt="" loading="lazy"><span>${esc(card.title)}</span><small>${selected.includes(card.id) ? '선택함' : '선택하기'}</small></button>`).join('')}</div>${pages > 1 ? `<nav class="qa-curation-pages" aria-label="소유 카드 선택 페이지"><button class="button secondary" data-action="qa-curation-page" data-page="${shownPage - 1}" ${shownPage === 0 || busy ? 'disabled' : ''}>이전</button><span>${shownPage + 1}/${pages}</span><button class="button secondary" data-action="qa-curation-page" data-page="${shownPage + 1}" ${shownPage === pages - 1 || busy ? 'disabled' : ''}>다음</button></nav>` : ''}${candidates.length < 3 ? '<p class="qa-empty">카드를 세 장 모으면 함께 담을 수 있어요.</p>' : ''}` : `<p role="status">모두 소유한 카드 ${selected.length}/6장</p>`}${error ? `<p class="qa-error" role="alert">${esc(error)}</p>` : ''}${ready ? `<figure class="qa-sheet-preview"><img src="${esc(previewUrl)}" alt="${title} 이미지 미리보기"><figcaption>기기에 저장할 이미지예요.</figcaption></figure><button class="button primary" data-action="qa-image-download">이미지 저장</button>` : ''}<button class="button ${ready ? 'secondary' : 'primary'}" data-action="qa-image-generate" ${busy || selected.length !== required ? 'disabled' : ''}>${busy ? '이미지에 담는 중…' : ready ? '다시 만들기' : '이미지 만들기'}</button><p class="small muted">${curation ? '선택은 이 화면에서만 유지돼요. ' : ''}이미지 만들기와 저장은 보상을 추가하지 않아요.</p></section>`;
}

export function definitionForCopy(state, cardId) {
  const card = ownedSheetCandidates(state).find((candidate) => candidate.id === cardId);
  if (!card) throw new Error('모은 카드에서 뜻을 복사할 수 있어요.');
  const content = postcardContent(card);
  return `${content.title} — ${content.definition}`;
}

export function renderDefinitionCopy(ctx, cardId) {
  const text = definitionForCopy(ctx.state, cardId);
  return `<section class="qa-tools qa-copy"><p class="qa-eyebrow">배운 한 줄</p><h2>뜻을 직접 복사해보세요</h2><p>이 브라우저에서는 자동 복사가 허용되지 않았어요. 아래 글을 길게 눌러 복사할 수 있어요.</p><label for="qa-definition-copy">카드의 공개된 뜻</label><textarea id="qa-definition-copy" readonly rows="5">${ctx.esc(text)}</textarea><p class="small muted">개인 메모는 포함하지 않아요. 외부로 보내거나 공유하지 않아요.</p></section>`;
}

function aborted() {
  return new DOMException('이미지 만들기를 취소했어요.', 'AbortError');
}

function bounded(task, signal, timeout = 10000) {
  return new Promise((resolve, reject) => {
    let timer;
    const finish = (callback, value) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      callback(value);
    };
    const cancel = () => finish(reject, aborted());
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(
      () => finish(reject, new Error('이미지 준비가 오래 걸려요. 다시 시도해주세요.')),
      timeout,
    );
    Promise.resolve(task).then(
      (value) => finish(resolve, value),
      (error) => finish(reject, error),
    );
  });
}

function loadArtwork(path, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const clear = () => {
      image.onload = image.onerror = null;
      signal?.removeEventListener('abort', cancel);
    };
    const cancel = () => {
      clear();
      image.src = '';
      reject(aborted());
    };
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    image.onload = () => {
      clear();
      resolve(image);
    };
    image.onerror = () => {
      clear();
      reject(new Error('카드 그림을 불러오지 못했어요. 다시 만들어주세요.'));
    };
    image.src = path;
  });
}

function fittedImage(context, image, x, y, width, height) {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!(naturalWidth > 0 && naturalHeight > 0))
    throw new Error('카드 그림 크기를 확인할 수 없어요.');
  const scale = Math.min(width / naturalWidth, height / naturalHeight);
  const w = naturalWidth * scale,
    h = naturalHeight * scale;
  context.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

/** Render only the existing postcard's public projection, never the source card objects. */
export async function createKnowledgeSheet(
  cards,
  { title = '나의 지식 그림', signal, canvasFactory, imageLoader } = {},
) {
  if (
    ![3, 6].includes(cards?.length) ||
    new Set(cards.map((card) => card?.id)).size !== cards.length
  )
    throw new Error('서로 다른 소유 카드 세 장 또는 여섯 장을 골라주세요.');
  const content = cards.map((card) => postcardContent(card));
  if (signal?.aborted) throw aborted();
  const canvas = canvasFactory ? canvasFactory() : document.createElement('canvas');
  const work = new AbortController();
  const cancel = () => work.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (globalThis.document?.fonts)
      await bounded(
        Promise.all([
          document.fonts.ready,
          document.fonts.load('600 48px Pretendard', content.map((item) => item.title).join('')),
        ]),
        work.signal,
      );
    const images = await bounded(
      Promise.all(content.map((item) => (imageLoader ?? loadArtwork)(item.image, work.signal))),
      work.signal,
    );
    if (work.signal.aborted) throw aborted();
    const six = content.length === 6;
    canvas.width = 1080;
    canvas.height = six ? 1920 : 1440;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('이 브라우저에서 이미지를 만들 수 없어요.');
    c.fillStyle = '#101214';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.textBaseline = 'top';
    c.fillStyle = '#f2f0eb';
    c.font = '500 62px "Vereum Editorial", Georgia, serif';
    c.fillText('VEREUM', 64, 44);
    c.font = '500 32px Pretendard, sans-serif';
    wrapCanvasText(c, title, 952, 2).forEach((line, index) =>
      c.fillText(line, 64, 119 + 43 * index),
    );
    const rowHeight = six ? 534 : 386;
    content.forEach((item, index) => {
      const x = six ? 64 + (index % 2) * 492 : 64;
      const y = 220 + Math.floor(index / (six ? 2 : 1)) * rowHeight;
      c.fillStyle = '#454c48';
      c.fillRect(x, y - 15, six ? 460 : 952, 1);
      if (six) {
        fittedImage(c, images[index], x, y, 460, 294);
        c.fillStyle = '#f2f0eb';
        c.font = '600 35px Pretendard, sans-serif';
        wrapCanvasText(c, item.title, 452, 2).forEach((line, i) =>
          c.fillText(line, x, y + 309 + 44 * i),
        );
        c.fillStyle = '#baccc5';
        c.font = '400 25px Pretendard, sans-serif';
        c.fillText(item.domain, x, y + 402, 452);
        c.fillStyle = '#f2f0eb';
        c.font = '400 26px Pretendard, sans-serif';
        wrapCanvasText(c, item.definition, 452, 2).forEach((line, i) =>
          c.fillText(line, x, y + 443 + 37 * i),
        );
      } else {
        fittedImage(c, images[index], x, y, 196, 294);
        c.fillStyle = '#baccc5';
        c.font = '400 25px Pretendard, sans-serif';
        c.fillText(item.domain, x + 236, y + 12, 716);
        c.fillStyle = '#f2f0eb';
        c.font = '600 46px Pretendard, sans-serif';
        const lines = wrapCanvasText(c, item.title, 716, 2);
        lines.forEach((line, i) => c.fillText(line, x + 236, y + 64 + 60 * i));
        c.font = '400 32px Pretendard, sans-serif';
        wrapCanvasText(c, item.definition, 716, 3).forEach((line, i) =>
          c.fillText(line, x + 236, y + 80 + 60 * lines.length + 46 * i),
        );
      }
    });
    c.fillStyle = '#ada9a3';
    c.font = '400 23px Pretendard, sans-serif';
    c.fillText('모은 지식을 다시 꺼내 읽는 시간', 64, canvas.height - 58);
    const blob = await bounded(
      new Promise((resolve, reject) =>
        canvas.toBlob(
          (value) =>
            value ? resolve(value) : reject(new Error('이미지 저장을 준비하지 못했어요.')),
          'image/png',
        ),
      ),
      work.signal,
    );
    if (work.signal.aborted) throw aborted();
    return {
      blob,
      fileName: `VEREUM-${six ? '지식여정' : '나의취향세장'}.png`,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    signal?.removeEventListener('abort', cancel);
    work.abort();
    canvas.width = canvas.height = 0;
  }
}
