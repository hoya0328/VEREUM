import { badge } from './adventure-ui.js';
import { cardImage } from './island-world.js';

const labels = Object.freeze({ bronze: '브론즈', silver: '실버', gold: '골드' });
const domains = Object.freeze({
  harbor: '생활경제',
  civic: '사회와 미디어',
  science: '우주와 항공',
  history: '한국사 · 조선',
});
const ink = '#f2f0eb',
  paper = '#101214',
  muted = '#ada9a3',
  sage = '#baccc5';

function owned(card) {
  if (!card || card.owned !== true || typeof card.id !== 'string' || !/^[a-z0-9-]+$/.test(card.id))
    throw new Error('모은 카드에서만 사용할 수 있어요.');
  return card;
}

function plain(value, max = 600) {
  return typeof value === 'string'
    ? [
        ...value
          .normalize('NFC')
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim(),
      ]
        .slice(0, max)
        .join('')
    : '';
}

function domain(ctx, card) {
  return (
    ctx.state.regions.find((region) => region.id === card.regionId)?.domain ??
    domains[card.regionId] ??
    '이전 탐험'
  );
}

function sourceList(card) {
  const entries = card.evidence?.length ? card.evidence : card.source ? [card.source] : [];
  const seen = new Set();
  return entries.flatMap((source) => {
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'https:' || url.username || url.password || seen.has(url.href))
        return [];
      seen.add(url.href);
      return [
        { url: url.href, label: plain(source.label, 100) || url.hostname, host: url.hostname },
      ];
    } catch {
      return [];
    }
  });
}

/** A deliberate public-content projection. Never copy journal, player or session fields. */
export function postcardContent(card, regionLabel = '') {
  owned(card);
  const source = sourceList(card)[0];
  return {
    title: plain(card.title, 100) || '나의 지식 카드',
    definition: plain(card.learning?.oneLine || card.summary || card.explanation, 420),
    domain: plain(regionLabel, 60) || domains[card.regionId] || '이전 탐험',
    grade: labels[card.difficulty] || '',
    sourceHost: source?.host ?? 'VEREUM 지식 도감',
    image: cardImage(card),
  };
}

export function comparisonCandidates(state, sourceId, query = '') {
  const search = plain(query, 100).toLocaleLowerCase('ko-KR');
  const seen = new Set([sourceId]);
  return [...(state.collection ?? []), ...(state.archiveCards ?? [])]
    .filter((card) => {
      if (card.owned !== true || typeof card.id !== 'string' || seen.has(card.id)) return false;
      seen.add(card.id);
      return (
        !search ||
        `${plain(card.title)} ${plain(card.summary)}`.toLocaleLowerCase('ko-KR').includes(search)
      );
    })
    .sort((a, b) => (Number(b.acquiredAt) || 0) - (Number(a.acquiredAt) || 0));
}

export function renderComparePicker(ctx, sourceCard, query = '') {
  owned(sourceCard);
  const { esc } = ctx;
  const candidates = comparisonCandidates(ctx.state, sourceCard.id, query);
  const hasOther = comparisonCandidates(ctx.state, sourceCard.id).length > 0;
  return `<section class="ct-tools ct-picker"><header><p class="ct-domain">나란히 읽기</p><h2>어떤 카드와 비교할까요?</h2><p class="ct-intro">두 개념의 뜻과 쓰임을 한 화면에서 살펴봐요.</p></header>
    <div class="ct-selected"><img src="${esc(cardImage(sourceCard))}" alt=""><span><small>먼저 고른 카드</small><strong>${esc(sourceCard.title)}</strong></span>${badge(sourceCard.difficulty)}</div>
    ${hasOther ? `<form class="ct-search" data-compare-search data-card="${esc(sourceCard.id)}"><label for="compare-card-query">모은 카드에서 찾기</label><div><input id="compare-card-query" name="query" type="search" maxlength="100" value="${esc(query)}" placeholder="단어나 뜻으로 찾기" autocomplete="off"><button class="button secondary" type="submit">찾기</button></div></form>` : ''}
    <div class="ct-picker-list" aria-label="함께 읽을 소유 카드">${
      candidates.length
        ? candidates
            .slice(0, 48)
            .map(
              (card) =>
                `<button class="ct-candidate" data-action="compare-with" data-card="${esc(sourceCard.id)}" data-other="${esc(card.id)}"><img src="${esc(cardImage(card))}" alt="" loading="lazy"><span><strong>${esc(card.title)}</strong><small>${esc(domain(ctx, card))}</small></span><span aria-hidden="true">+</span></button>`,
            )
            .join('')
        : `<div class="ct-empty"><h3>${hasOther ? '이 이름의 카드는 아직 없어요' : '카드 한 장을 더 만나보세요'}</h3><p>${hasOther ? '다른 단어나 짧은 뜻으로 찾아보세요.' : '카드를 두 장 이상 모으면, 뜻과 활용 예를 나란히 읽을 수 있어요.'}</p></div>`
    }</div>
    ${candidates.length > 48 ? '<p class="small muted">최근 모은 카드 48장을 보여드려요. 검색하면 다른 카드도 찾을 수 있어요.</p>' : ''}
    <button class="button secondary ct-return" data-action="explore-card" data-card="${esc(sourceCard.id)}">원래 카드로 돌아가기</button></section>`;
}

function comparisonSources(ctx, card) {
  const sources = sourceList(card);
  return sources.length
    ? sources
        .map(
          (source) =>
            `<a href="${ctx.esc(source.url)}" target="_blank" rel="noopener noreferrer">${ctx.esc(source.label)}</a>`,
        )
        .join('')
    : '<span class="muted">카드 상세에서 확인해주세요.</span>';
}

export function renderCardComparison(ctx, left, right) {
  owned(left);
  owned(right);
  if (left.id === right.id) throw new Error('서로 다른 카드 두 장을 골라주세요.');
  const { esc } = ctx;
  const fields = [
    ['뜻', (card) => card.learning?.oneLine || card.summary || card.explanation],
    ['이럴 때 써요', (card) => card.learning?.example],
    ['알아둘 점', (card) => card.learning?.limit],
  ];
  return `<section class="ct-tools ct-comparison"><header><p class="ct-domain">나란히 읽기</p><h2>두 카드의 뜻과 쓰임</h2><p class="ct-intro">뜻과 활용 예를 나란히 읽어보세요.</p></header><div class="ct-pair-heads">${[left, right].map((card) => `<article><img src="${esc(cardImage(card))}" alt="${esc(card.title)} 일러스트" loading="lazy"><p>${esc(domain(ctx, card))}</p><h3>${esc(card.title)}</h3>${badge(card.difficulty)}</article>`).join('')}</div>
    ${fields
      .filter(([, value]) => value(left) || value(right))
      .map(
        ([label, value]) =>
          `<section class="ct-pair-row"><h3>${label}</h3><div>${[left, right].map((card) => `<p class="comparison-copy${label === '뜻' ? ' comparison-definition' : ''}" aria-label="${esc(card.title)}, ${label}">${esc(value(card) || '이 카드에는 아직 별도 설명이 없어요.')}</p>`).join('')}</div></section>`,
      )
      .join('')}
    <section class="ct-pair-row ct-pair-sources"><h3>더 읽어보기</h3><div>${[left, right].map((card) => `<div>${comparisonSources(ctx, card)}</div>`).join('')}</div></section>
    <div class="ct-pair-actions"><button class="button secondary" data-action="card-compare" data-card="${esc(left.id)}">다른 카드와 읽기</button><button class="button primary" data-action="explore-card" data-card="${esc(left.id)}">${esc(left.title)} 돌아가기</button></div></section>`;
}

export function renderPostcard(
  ctx,
  card,
  { status = '', error = '', ready = false, busy = false, canShare = false, previewUrl = '' } = {},
) {
  const content = postcardContent(card, domain(ctx, card)),
    { esc } = ctx;
  const safePreview =
    typeof previewUrl === 'string' && previewUrl.startsWith('blob:') ? previewUrl : '';
  return `<section class="ct-tools ct-postcard"><header><p class="ct-domain">지식 엽서</p><h2>알게 된 말, 한 장으로</h2><p class="ct-intro">일러스트와 뜻을 이미지로 간직하세요.</p></header><div class="ct-postcard-preview" aria-label="${esc(content.title)} 지식 엽서 미리보기">${safePreview ? `<img class="ct-generated-postcard" src="${esc(safePreview)}" alt="${esc(content.title)}와 뜻이 담긴 VEREUM 지식 엽서">` : `<div class="ct-postcard-mock"><span class="ct-postcard-brand">VEREUM</span><img class="ct-postcard-art" src="${esc(content.image)}" alt=""><p class="ct-domain">${esc(content.domain)}${content.grade ? ` · ${content.grade}` : ''}</p><strong>${esc(content.title)}</strong><p class="ct-postcard-definition">${esc(content.definition)}</p><small>${esc(content.sourceHost)}</small></div>`}</div>
    <p class="ct-privacy-note">카드의 뜻과 그림만 담겨요. 내 메모와 학습 기록은 넣지 않아요.</p>
    ${error ? `<p class="ct-tool-error" role="alert">${esc(error)}</p>` : ''}<p class="ct-tool-status" role="status" aria-live="polite">${esc(status || (busy ? '엽서를 만들고 있어요.' : ready ? '이미지가 준비됐어요.' : '이미지를 만든 뒤 저장하거나 공유할 수 있어요.'))}</p>
    <div class="ct-postcard-actions">${ready ? `<button class="button primary" data-action="postcard-download">이미지 저장</button>${canShare ? '<button class="button secondary" data-action="postcard-share">공유하기</button>' : ''}` : `<button class="button primary" data-action="postcard-generate" ${busy ? 'disabled' : ''}>${busy ? '만드는 중…' : error ? '다시 만들기' : '엽서 만들기'}</button>`}</div>
    ${ready && !canShare ? '<p class="small muted">이 브라우저에서는 이미지를 저장한 뒤 공유해주세요.</p>' : ''}<button class="text-button ct-return" data-action="explore-card" data-card="${esc(card.id)}">카드로 돌아가기</button></section>`;
}

const segmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ko', { granularity: 'grapheme' })
    : null;
const characters = (text) =>
  segmenter ? Array.from(segmenter.segment(text), (item) => item.segment) : Array.from(text);

/** Measured wrapping keeps Korean and emoji clusters intact, including a narrow final line. */
export function wrapCanvasText(context, value, maxWidth, maxLines = Infinity) {
  if (!Number.isFinite(maxWidth) || maxWidth <= 0 || maxLines < 1) return [];
  const chars = characters(plain(value, 1200));
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const next = line + chars[i];
    if (line && context.measureText(next).width > maxWidth) {
      lines.push(line.trimEnd());
      if (lines.length === maxLines) {
        let final = lines[maxLines - 1];
        while (final && context.measureText(final + '…').width > maxWidth)
          final = characters(final).slice(0, -1).join('');
        lines[maxLines - 1] = final + '…';
        return lines;
      }
      line = chars[i].trimStart();
    } else line = next;
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

function abortError() {
  return new DOMException('엽서 만들기를 취소했어요.', 'AbortError');
}

function waitFor(task, signal, timeout = 10000) {
  return new Promise((resolve, reject) => {
    let timer;
    const finish = (fn, result) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      fn(result);
    };
    const cancel = () => finish(reject, abortError());
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(
      () =>
        finish(reject, new Error('준비가 오래 걸리고 있어요. 연결을 확인하고 다시 만들어주세요.')),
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
      reject(abortError());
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
    // cardImage constructs a same-origin asset path; no remote image or user URL is accepted.
    image.src = path;
  });
}

function drawPostcard(canvas, content, image) {
  canvas.width = 1080;
  canvas.height = 1440;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('이 브라우저에서 이미지를 만들 수 없어요.');
  context.fillStyle = paper;
  context.fillRect(0, 0, 1080, 1440);
  context.textBaseline = 'top';
  context.fillStyle = ink;
  context.font = '500 64px "Vereum Editorial", Georgia, serif';
  context.fillText('VEREUM', 72, 48);
  context.font = '400 25px Pretendard, sans-serif';
  context.textAlign = 'right';
  context.fillStyle = muted;
  context.fillText('한 장의 지식', 1008, 78);
  context.textAlign = 'left';
  context.fillStyle = '#454c48';
  context.fillRect(72, 130, 936, 1);
  const naturalWidth = image.naturalWidth || image.width,
    naturalHeight = image.naturalHeight || image.height;
  if (!(naturalWidth > 0 && naturalHeight > 0))
    throw new Error('카드 그림의 크기를 확인할 수 없어요.');
  const scale = Math.min(432 / naturalWidth, 648 / naturalHeight);
  const width = naturalWidth * scale,
    height = naturalHeight * scale;
  context.drawImage(image, (1080 - width) / 2, 162 + (648 - height) / 2, width, height);
  context.fillStyle = sage;
  context.font = '500 28px Pretendard, sans-serif';
  context.fillText(`${content.domain}${content.grade ? ` · ${content.grade}` : ''}`, 72, 858, 936);
  context.fillStyle = ink;
  let titleSize = 68;
  context.font = `600 ${titleSize}px Pretendard, sans-serif`;
  while (wrapCanvasText(context, content.title, 936).length > 2 && titleSize > 44) {
    titleSize -= 4;
    context.font = `600 ${titleSize}px Pretendard, sans-serif`;
  }
  const titleLines = wrapCanvasText(context, content.title, 936, 2),
    titleLeading = titleSize * 1.35;
  titleLines.forEach((line, i) => context.fillText(line, 72, 916 + i * titleLeading));
  const definitionY = 916 + titleLines.length * titleLeading + 28;
  context.font = '400 40px Pretendard, sans-serif';
  context.fillStyle = ink;
  const maxLines = Math.max(2, Math.floor((1290 - definitionY) / 60));
  wrapCanvasText(context, content.definition, 936, maxLines).forEach((line, i) =>
    context.fillText(line, 72, definitionY + i * 60),
  );
  context.fillStyle = '#454c48';
  context.fillRect(72, 1330, 936, 1);
  context.fillStyle = muted;
  context.font = '400 24px Pretendard, sans-serif';
  context.fillText(
    wrapCanvasText(context, `출처 ${content.sourceHost}`, 500, 1)[0] ?? '',
    72,
    1366,
  );
  context.textAlign = 'right';
  context.fillText('하루 한 질문, 새로운 말 하나', 1008, 1366);
  context.textAlign = 'left';
}

export async function createPostcard(
  card,
  { regionLabel = '', signal, canvasFactory, imageLoader } = {},
) {
  const content = postcardContent(card, regionLabel);
  if (signal?.aborted) throw abortError();
  const canvas = canvasFactory ? canvasFactory() : document.createElement('canvas');
  const work = new AbortController();
  const cancel = () => work.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const fonts = globalThis.document?.fonts;
    if (fonts) {
      await waitFor(
        Promise.all([
          fonts.ready,
          fonts.load('600 68px Pretendard', content.title + content.definition),
          fonts.load('500 64px "Vereum Editorial"', 'VEREUM'),
        ]),
        work.signal,
      );
    }
    const image = await waitFor(
      (imageLoader ?? loadArtwork)(content.image, work.signal),
      work.signal,
    );
    if (work.signal.aborted) throw abortError();
    drawPostcard(canvas, content, image);
    const blob = await waitFor(
      new Promise((resolve, reject) => {
        try {
          canvas.toBlob(
            (result) =>
              result
                ? resolve(result)
                : reject(new Error('이미지를 저장하지 못했어요. 다시 만들어주세요.')),
            'image/png',
          );
        } catch {
          reject(new Error('카드 그림을 이미지로 저장할 수 없어요. 다시 만들어주세요.'));
        }
      }),
      work.signal,
    );
    if (work.signal.aborted) throw abortError();
    const fileTitle =
      content.title
        .replace(/[^\p{L}\p{N} _-]/gu, '')
        .trim()
        .slice(0, 50) || '지식카드';
    return {
      blob,
      fileName: `VEREUM-${fileTitle}.png`,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    signal?.removeEventListener('abort', cancel);
    work.abort();
    canvas.width = canvas.height = 0;
  }
}

function postcardBlob(result) {
  if (!(result?.blob instanceof Blob) || result.blob.type !== 'image/png')
    throw new Error('먼저 엽서 이미지를 만들어주세요.');
  return result.blob;
}

function postcardFile(result) {
  postcardBlob(result);
  return new File([result.blob], result.fileName || 'VEREUM-지식카드.png', { type: 'image/png' });
}

export function postcardShareSupported(result) {
  if (
    typeof File !== 'function' ||
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  )
    return false;
  try {
    return navigator.canShare({ files: [postcardFile(result)] }) === true;
  } catch {
    return false;
  }
}

/** Call directly from the ready screen's click handler, without preceding asynchronous work. */
export function sharePostcard(result) {
  if (!postcardShareSupported(result)) return Promise.resolve(false);
  return navigator.share({ files: [postcardFile(result)] }).then(() => true);
}

export function downloadPostcard(result) {
  postcardBlob(result);
  const url = URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = result.fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Safari may begin reading after the click returns; retain the URL briefly.
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
}
